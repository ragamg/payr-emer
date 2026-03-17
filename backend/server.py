from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Config
JWT_SECRET = os.environ.get('JWT_SECRET', 'payroll-secret-key-change-in-production')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

security = HTTPBearer()

# Create the main app
app = FastAPI(title="Payroll System API")
api_router = APIRouter(prefix="/api")

# ===================== MODELS =====================

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: str = "employee"  # admin, manager, employee

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    email: str
    name: str
    role: str
    created_at: str

class EmployeeCreate(BaseModel):
    name: str
    email: EmailStr
    phone: str
    department: str
    position: str
    base_salary: float
    hire_date: str
    status: str = "active"

class EmployeeUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    department: Optional[str] = None
    position: Optional[str] = None
    base_salary: Optional[float] = None
    status: Optional[str] = None

class EmployeeResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    email: str
    phone: str
    department: str
    position: str
    base_salary: float
    hire_date: str
    status: str
    created_at: str

class AttendanceCreate(BaseModel):
    employee_id: str
    date: str
    check_in: Optional[str] = None
    check_out: Optional[str] = None
    status: str = "present"  # present, absent, late, half_day

class AttendanceResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    employee_id: str
    employee_name: Optional[str] = None
    date: str
    check_in: Optional[str] = None
    check_out: Optional[str] = None
    status: str
    hours_worked: Optional[float] = None

class LeaveCreate(BaseModel):
    employee_id: str
    leave_type: str  # sick, casual, annual, unpaid
    start_date: str
    end_date: str
    reason: str

class LeaveResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    employee_id: str
    employee_name: Optional[str] = None
    leave_type: str
    start_date: str
    end_date: str
    reason: str
    status: str  # pending, approved, rejected
    created_at: str

class PayrollCreate(BaseModel):
    employee_id: str
    month: str  # YYYY-MM format
    basic_salary: float
    allowances: float = 0
    deductions: float = 0
    tax: float = 0
    bonus: float = 0
    overtime_hours: float = 0
    overtime_rate: float = 0

class PayrollResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    employee_id: str
    employee_name: Optional[str] = None
    month: str
    basic_salary: float
    allowances: float
    deductions: float
    tax: float
    bonus: float
    overtime_hours: float
    overtime_rate: float
    overtime_pay: float
    gross_salary: float
    net_salary: float
    status: str  # draft, processed, paid
    created_at: str

class TaxConfigCreate(BaseModel):
    name: str
    percentage: float
    description: str
    is_active: bool = True

class TaxConfigResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    percentage: float
    description: str
    is_active: bool

# ===================== AUTH HELPERS =====================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "email": email,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def admin_required(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") not in ["admin", "manager"]:
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user

# ===================== AUTH ENDPOINTS =====================

@api_router.post("/auth/register", response_model=dict)
async def register(user: UserCreate):
    existing = await db.users.find_one({"email": user.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "email": user.email,
        "password": hash_password(user.password),
        "name": user.name,
        "role": user.role,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user_doc)
    
    token = create_token(user_id, user.email, user.role)
    return {
        "token": token,
        "user": {
            "id": user_id,
            "email": user.email,
            "name": user.name,
            "role": user.role
        }
    }

@api_router.post("/auth/login", response_model=dict)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_token(user["id"], user["email"], user["role"])
    return {
        "token": token,
        "user": {
            "id": user["id"],
            "email": user["email"],
            "name": user["name"],
            "role": user["role"]
        }
    }

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    user = await db.users.find_one({"id": current_user["user_id"]}, {"_id": 0, "password": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

# ===================== EMPLOYEE ENDPOINTS =====================

@api_router.post("/employees", response_model=EmployeeResponse)
async def create_employee(employee: EmployeeCreate, current_user: dict = Depends(admin_required)):
    employee_id = str(uuid.uuid4())
    employee_doc = {
        "id": employee_id,
        **employee.model_dump(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.employees.insert_one(employee_doc)
    return {**employee_doc}

@api_router.get("/employees", response_model=List[EmployeeResponse])
async def get_employees(current_user: dict = Depends(get_current_user)):
    employees = await db.employees.find({}, {"_id": 0}).to_list(1000)
    return employees

@api_router.get("/employees/{employee_id}", response_model=EmployeeResponse)
async def get_employee(employee_id: str, current_user: dict = Depends(get_current_user)):
    employee = await db.employees.find_one({"id": employee_id}, {"_id": 0})
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    return employee

@api_router.put("/employees/{employee_id}", response_model=EmployeeResponse)
async def update_employee(employee_id: str, update: EmployeeUpdate, current_user: dict = Depends(admin_required)):
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No update data provided")
    
    result = await db.employees.update_one({"id": employee_id}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Employee not found")
    
    employee = await db.employees.find_one({"id": employee_id}, {"_id": 0})
    return employee

@api_router.delete("/employees/{employee_id}")
async def delete_employee(employee_id: str, current_user: dict = Depends(admin_required)):
    result = await db.employees.delete_one({"id": employee_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Employee not found")
    return {"message": "Employee deleted successfully"}

# ===================== ATTENDANCE ENDPOINTS =====================

@api_router.post("/attendance", response_model=AttendanceResponse)
async def create_attendance(attendance: AttendanceCreate, current_user: dict = Depends(admin_required)):
    attendance_id = str(uuid.uuid4())
    
    # Calculate hours worked if both check_in and check_out provided
    hours_worked = None
    if attendance.check_in and attendance.check_out:
        try:
            check_in_time = datetime.fromisoformat(attendance.check_in)
            check_out_time = datetime.fromisoformat(attendance.check_out)
            hours_worked = round((check_out_time - check_in_time).total_seconds() / 3600, 2)
        except:
            pass
    
    attendance_doc = {
        "id": attendance_id,
        **attendance.model_dump(),
        "hours_worked": hours_worked,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.attendance.insert_one(attendance_doc)
    
    # Get employee name
    employee = await db.employees.find_one({"id": attendance.employee_id}, {"_id": 0, "name": 1})
    return {**attendance_doc, "employee_name": employee["name"] if employee else None}

@api_router.get("/attendance", response_model=List[AttendanceResponse])
async def get_attendance(
    employee_id: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if employee_id:
        query["employee_id"] = employee_id
    if start_date:
        query["date"] = {"$gte": start_date}
    if end_date:
        if "date" in query:
            query["date"]["$lte"] = end_date
        else:
            query["date"] = {"$lte": end_date}
    
    attendance_records = await db.attendance.find(query, {"_id": 0}).to_list(1000)
    
    # Enrich with employee names
    employee_ids = list(set([a["employee_id"] for a in attendance_records]))
    employees = await db.employees.find({"id": {"$in": employee_ids}}, {"_id": 0, "id": 1, "name": 1}).to_list(1000)
    employee_map = {e["id"]: e["name"] for e in employees}
    
    for record in attendance_records:
        record["employee_name"] = employee_map.get(record["employee_id"])
    
    return attendance_records

# ===================== LEAVE ENDPOINTS =====================

@api_router.post("/leave", response_model=LeaveResponse)
async def create_leave(leave: LeaveCreate, current_user: dict = Depends(get_current_user)):
    leave_id = str(uuid.uuid4())
    leave_doc = {
        "id": leave_id,
        **leave.model_dump(),
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.leaves.insert_one(leave_doc)
    
    employee = await db.employees.find_one({"id": leave.employee_id}, {"_id": 0, "name": 1})
    return {**leave_doc, "employee_name": employee["name"] if employee else None}

@api_router.get("/leave", response_model=List[LeaveResponse])
async def get_leaves(
    employee_id: Optional[str] = None,
    status: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if employee_id:
        query["employee_id"] = employee_id
    if status:
        query["status"] = status
    
    leaves = await db.leaves.find(query, {"_id": 0}).to_list(1000)
    
    # Enrich with employee names
    employee_ids = list(set([l["employee_id"] for l in leaves]))
    employees = await db.employees.find({"id": {"$in": employee_ids}}, {"_id": 0, "id": 1, "name": 1}).to_list(1000)
    employee_map = {e["id"]: e["name"] for e in employees}
    
    for leave in leaves:
        leave["employee_name"] = employee_map.get(leave["employee_id"])
    
    return leaves

@api_router.put("/leave/{leave_id}/status")
async def update_leave_status(leave_id: str, status: str, current_user: dict = Depends(admin_required)):
    if status not in ["approved", "rejected"]:
        raise HTTPException(status_code=400, detail="Invalid status")
    
    result = await db.leaves.update_one({"id": leave_id}, {"$set": {"status": status}})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Leave request not found")
    
    # Mock email notification
    leave = await db.leaves.find_one({"id": leave_id}, {"_id": 0})
    if leave:
        employee = await db.employees.find_one({"id": leave["employee_id"]}, {"_id": 0})
        if employee:
            logging.info(f"[MOCK EMAIL] Leave {status} notification sent to {employee['email']}")
    
    return {"message": f"Leave {status} successfully"}

# ===================== PAYROLL ENDPOINTS =====================

@api_router.post("/payroll", response_model=PayrollResponse)
async def create_payroll(payroll: PayrollCreate, current_user: dict = Depends(admin_required)):
    payroll_id = str(uuid.uuid4())
    
    # Calculate overtime pay
    overtime_pay = payroll.overtime_hours * payroll.overtime_rate
    
    # Calculate gross and net salary
    gross_salary = payroll.basic_salary + payroll.allowances + payroll.bonus + overtime_pay
    net_salary = gross_salary - payroll.deductions - payroll.tax
    
    payroll_doc = {
        "id": payroll_id,
        **payroll.model_dump(),
        "overtime_pay": overtime_pay,
        "gross_salary": gross_salary,
        "net_salary": net_salary,
        "status": "draft",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.payroll.insert_one(payroll_doc)
    
    employee = await db.employees.find_one({"id": payroll.employee_id}, {"_id": 0, "name": 1})
    return {**payroll_doc, "employee_name": employee["name"] if employee else None}

@api_router.get("/payroll", response_model=List[PayrollResponse])
async def get_payroll(
    employee_id: Optional[str] = None,
    month: Optional[str] = None,
    status: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if employee_id:
        query["employee_id"] = employee_id
    if month:
        query["month"] = month
    if status:
        query["status"] = status
    
    payrolls = await db.payroll.find(query, {"_id": 0}).to_list(1000)
    
    # Enrich with employee names
    employee_ids = list(set([p["employee_id"] for p in payrolls]))
    employees = await db.employees.find({"id": {"$in": employee_ids}}, {"_id": 0, "id": 1, "name": 1}).to_list(1000)
    employee_map = {e["id"]: e["name"] for e in employees}
    
    for payroll in payrolls:
        payroll["employee_name"] = employee_map.get(payroll["employee_id"])
    
    return payrolls

@api_router.put("/payroll/{payroll_id}/status")
async def update_payroll_status(payroll_id: str, status: str, current_user: dict = Depends(admin_required)):
    if status not in ["processed", "paid"]:
        raise HTTPException(status_code=400, detail="Invalid status")
    
    result = await db.payroll.update_one({"id": payroll_id}, {"$set": {"status": status}})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Payroll record not found")
    
    if status == "paid":
        # Mock payment processing
        payroll = await db.payroll.find_one({"id": payroll_id}, {"_id": 0})
        if payroll:
            logging.info(f"[MOCK PAYMENT] Processing payment of ${payroll['net_salary']} for payroll {payroll_id}")
            # Mock email notification
            employee = await db.employees.find_one({"id": payroll["employee_id"]}, {"_id": 0})
            if employee:
                logging.info(f"[MOCK EMAIL] Payslip notification sent to {employee['email']}")
    
    return {"message": f"Payroll status updated to {status}"}

# ===================== TAX CONFIG ENDPOINTS =====================

@api_router.post("/tax-config", response_model=TaxConfigResponse)
async def create_tax_config(config: TaxConfigCreate, current_user: dict = Depends(admin_required)):
    config_id = str(uuid.uuid4())
    config_doc = {
        "id": config_id,
        **config.model_dump()
    }
    await db.tax_config.insert_one(config_doc)
    return config_doc

@api_router.get("/tax-config", response_model=List[TaxConfigResponse])
async def get_tax_configs(current_user: dict = Depends(get_current_user)):
    configs = await db.tax_config.find({}, {"_id": 0}).to_list(100)
    return configs

@api_router.put("/tax-config/{config_id}", response_model=TaxConfigResponse)
async def update_tax_config(config_id: str, config: TaxConfigCreate, current_user: dict = Depends(admin_required)):
    result = await db.tax_config.update_one({"id": config_id}, {"$set": config.model_dump()})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Config not found")
    updated = await db.tax_config.find_one({"id": config_id}, {"_id": 0})
    return updated

# ===================== REPORTS/ANALYTICS ENDPOINTS =====================

@api_router.get("/reports/dashboard")
async def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    # Employee stats
    total_employees = await db.employees.count_documents({})
    active_employees = await db.employees.count_documents({"status": "active"})
    
    # Payroll stats for current month
    current_month = datetime.now(timezone.utc).strftime("%Y-%m")
    payroll_pipeline = [
        {"$match": {"month": current_month}},
        {"$group": {
            "_id": None,
            "total_payroll": {"$sum": "$net_salary"},
            "total_tax": {"$sum": "$tax"},
            "count": {"$sum": 1}
        }}
    ]
    payroll_stats = await db.payroll.aggregate(payroll_pipeline).to_list(1)
    
    # Leave stats
    pending_leaves = await db.leaves.count_documents({"status": "pending"})
    
    # Attendance stats for today
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    present_today = await db.attendance.count_documents({"date": today, "status": "present"})
    absent_today = await db.attendance.count_documents({"date": today, "status": "absent"})
    
    # Department breakdown
    dept_pipeline = [
        {"$match": {"status": "active"}},
        {"$group": {"_id": "$department", "count": {"$sum": 1}}}
    ]
    dept_stats = await db.employees.aggregate(dept_pipeline).to_list(100)
    
    # Monthly payroll trend (last 6 months)
    six_months_ago = (datetime.now(timezone.utc) - timedelta(days=180)).strftime("%Y-%m")
    trend_pipeline = [
        {"$match": {"month": {"$gte": six_months_ago}}},
        {"$group": {
            "_id": "$month",
            "total": {"$sum": "$net_salary"},
            "count": {"$sum": 1}
        }},
        {"$sort": {"_id": 1}}
    ]
    payroll_trend = await db.payroll.aggregate(trend_pipeline).to_list(12)
    
    return {
        "employees": {
            "total": total_employees,
            "active": active_employees,
            "departments": [{"name": d["_id"], "count": d["count"]} for d in dept_stats]
        },
        "payroll": {
            "current_month": current_month,
            "total": payroll_stats[0]["total_payroll"] if payroll_stats else 0,
            "tax": payroll_stats[0]["total_tax"] if payroll_stats else 0,
            "processed": payroll_stats[0]["count"] if payroll_stats else 0,
            "trend": [{"month": t["_id"], "total": t["total"], "count": t["count"]} for t in payroll_trend]
        },
        "leaves": {
            "pending": pending_leaves
        },
        "attendance": {
            "date": today,
            "present": present_today,
            "absent": absent_today
        }
    }

@api_router.get("/reports/payroll-summary")
async def get_payroll_summary(
    start_month: Optional[str] = None,
    end_month: Optional[str] = None,
    current_user: dict = Depends(admin_required)
):
    query = {}
    if start_month:
        query["month"] = {"$gte": start_month}
    if end_month:
        if "month" in query:
            query["month"]["$lte"] = end_month
        else:
            query["month"] = {"$lte": end_month}
    
    pipeline = [
        {"$match": query},
        {"$group": {
            "_id": "$month",
            "total_gross": {"$sum": "$gross_salary"},
            "total_net": {"$sum": "$net_salary"},
            "total_tax": {"$sum": "$tax"},
            "total_deductions": {"$sum": "$deductions"},
            "employee_count": {"$sum": 1}
        }},
        {"$sort": {"_id": -1}}
    ]
    
    summary = await db.payroll.aggregate(pipeline).to_list(100)
    return [
        {
            "month": s["_id"],
            "gross": s["total_gross"],
            "net": s["total_net"],
            "tax": s["total_tax"],
            "deductions": s["total_deductions"],
            "employees": s["employee_count"]
        }
        for s in summary
    ]

# ===================== ROOT ENDPOINT =====================

@api_router.get("/")
async def root():
    return {"message": "Payroll System API", "version": "1.0.0"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
