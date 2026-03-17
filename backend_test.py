import requests
import sys
import json
from datetime import datetime, timedelta

class PayrollSystemTester:
    def __init__(self, base_url="https://pay-system-mern.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.employee_id = None
        self.payroll_id = None
        self.leave_id = None
        self.attendance_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}" if not endpoint.startswith('http') else endpoint
        test_headers = {'Content-Type': 'application/json'}
        
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'
        
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        print(f"   Method: {method}")
        print(f"   Expected Status: {expected_status}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=30)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=30)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=30)

            print(f"   Actual Status: {response.status_code}")
            
            if response.status_code == expected_status:
                self.tests_passed += 1
                print(f"✅ PASSED - {name}")
                try:
                    return True, response.json() if response.text else {}
                except:
                    return True, {}
            else:
                print(f"❌ FAILED - {name}")
                print(f"   Response: {response.text[:500]}")
                return False, {}

        except Exception as e:
            print(f"❌ ERROR - {name}: {str(e)}")
            return False, {}

    def test_health_check(self):
        """Test API health"""
        return self.run_test("API Health Check", "GET", "", 200)

    def test_login_existing_user(self):
        """Test login with existing admin user"""
        success, response = self.run_test(
            "Login Existing Admin",
            "POST",
            "auth/login",
            200,
            data={"email": "admin@test.com", "password": "admin123"}
        )
        if success and 'token' in response:
            self.token = response['token']
            self.user_id = response['user']['id']
            print(f"   Token obtained: {self.token[:50]}...")
            return True
        return False

    def test_register_new_user(self):
        """Test user registration"""
        test_email = f"test_user_{datetime.now().strftime('%H%M%S')}@test.com"
        success, response = self.run_test(
            "Register New User",
            "POST",
            "auth/register",
            200,
            data={
                "email": test_email,
                "password": "TestPass123!",
                "name": "Test User",
                "role": "employee"
            }
        )
        return success

    def test_get_current_user(self):
        """Test get current user info"""
        return self.run_test("Get Current User", "GET", "auth/me", 200)[0]

    def test_create_employee(self):
        """Test employee creation"""
        success, response = self.run_test(
            "Create Employee",
            "POST",
            "employees",
            200,
            data={
                "name": "John Doe",
                "email": "john.doe@company.com",
                "phone": "+1234567890",
                "department": "Engineering",
                "position": "Senior Developer",
                "base_salary": 75000.0,
                "hire_date": "2024-01-15",
                "status": "active"
            }
        )
        if success and 'id' in response:
            self.employee_id = response['id']
            print(f"   Created employee ID: {self.employee_id}")
        return success

    def test_get_employees(self):
        """Test get all employees"""
        return self.run_test("Get All Employees", "GET", "employees", 200)[0]

    def test_get_employee_by_id(self):
        """Test get specific employee"""
        if not self.employee_id:
            print("   Skipping - no employee ID available")
            return True
        return self.run_test("Get Employee by ID", "GET", f"employees/{self.employee_id}", 200)[0]

    def test_update_employee(self):
        """Test employee update"""
        if not self.employee_id:
            print("   Skipping - no employee ID available")
            return True
        return self.run_test(
            "Update Employee",
            "PUT",
            f"employees/{self.employee_id}",
            200,
            data={"position": "Lead Developer"}
        )[0]

    def test_create_attendance(self):
        """Test attendance creation"""
        if not self.employee_id:
            print("   Skipping - no employee ID available")
            return True
        
        today = datetime.now().strftime("%Y-%m-%d")
        check_in = f"{today}T09:00:00"
        check_out = f"{today}T17:00:00"
        
        success, response = self.run_test(
            "Create Attendance",
            "POST",
            "attendance",
            200,
            data={
                "employee_id": self.employee_id,
                "date": today,
                "check_in": check_in,
                "check_out": check_out,
                "status": "present"
            }
        )
        if success and 'id' in response:
            self.attendance_id = response['id']
        return success

    def test_get_attendance(self):
        """Test get attendance records"""
        return self.run_test("Get Attendance Records", "GET", "attendance", 200)[0]

    def test_create_leave(self):
        """Test leave request creation"""
        if not self.employee_id:
            print("   Skipping - no employee ID available")
            return True
        
        start_date = (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d")
        end_date = (datetime.now() + timedelta(days=32)).strftime("%Y-%m-%d")
        
        success, response = self.run_test(
            "Create Leave Request",
            "POST",
            "leave",
            200,
            data={
                "employee_id": self.employee_id,
                "leave_type": "casual",
                "start_date": start_date,
                "end_date": end_date,
                "reason": "Personal vacation"
            }
        )
        if success and 'id' in response:
            self.leave_id = response['id']
        return success

    def test_get_leaves(self):
        """Test get leave requests"""
        return self.run_test("Get Leave Requests", "GET", "leave", 200)[0]

    def test_approve_leave(self):
        """Test leave approval"""
        if not self.leave_id:
            print("   Skipping - no leave ID available")
            return True
        return self.run_test("Approve Leave", "PUT", f"leave/{self.leave_id}/status?status=approved", 200)[0]

    def test_create_payroll(self):
        """Test payroll creation"""
        if not self.employee_id:
            print("   Skipping - no employee ID available")
            return True
        
        current_month = datetime.now().strftime("%Y-%m")
        success, response = self.run_test(
            "Create Payroll",
            "POST",
            "payroll",
            200,
            data={
                "employee_id": self.employee_id,
                "month": current_month,
                "basic_salary": 75000.0,
                "allowances": 5000.0,
                "deductions": 2000.0,
                "tax": 8000.0,
                "bonus": 1000.0,
                "overtime_hours": 10.0,
                "overtime_rate": 50.0
            }
        )
        if success and 'id' in response:
            self.payroll_id = response['id']
        return success

    def test_get_payroll(self):
        """Test get payroll records"""
        return self.run_test("Get Payroll Records", "GET", "payroll", 200)[0]

    def test_process_payroll(self):
        """Test payroll processing"""
        if not self.payroll_id:
            print("   Skipping - no payroll ID available")
            return True
        return self.run_test("Process Payroll", "PUT", f"payroll/{self.payroll_id}/status?status=processed", 200)[0]

    def test_pay_payroll(self):
        """Test payroll payment (should log mock payment)"""
        if not self.payroll_id:
            print("   Skipping - no payroll ID available")
            return True
        return self.run_test("Pay Payroll", "PUT", f"payroll/{self.payroll_id}/status?status=paid", 200)[0]

    def test_dashboard_stats(self):
        """Test dashboard statistics"""
        return self.run_test("Get Dashboard Stats", "GET", "reports/dashboard", 200)[0]

    def test_payroll_summary(self):
        """Test payroll summary report"""
        return self.run_test("Get Payroll Summary", "GET", "reports/payroll-summary", 200)[0]

    def test_delete_employee(self):
        """Test employee deletion (cleanup)"""
        if not self.employee_id:
            print("   Skipping - no employee ID available")
            return True
        return self.run_test("Delete Employee", "DELETE", f"employees/{self.employee_id}", 200)[0]

    def run_all_tests(self):
        """Run all API tests in sequence"""
        print("=" * 80)
        print("PAYROLL SYSTEM API TESTING")
        print("=" * 80)
        
        test_methods = [
            self.test_health_check,
            self.test_login_existing_user,
            self.test_register_new_user,
            self.test_get_current_user,
            self.test_create_employee,
            self.test_get_employees,
            self.test_get_employee_by_id,
            self.test_update_employee,
            self.test_create_attendance,
            self.test_get_attendance,
            self.test_create_leave,
            self.test_get_leaves,
            self.test_approve_leave,
            self.test_create_payroll,
            self.test_get_payroll,
            self.test_process_payroll,
            self.test_pay_payroll,
            self.test_dashboard_stats,
            self.test_payroll_summary,
            self.test_delete_employee
        ]
        
        for test_method in test_methods:
            try:
                result = test_method()
                if not result:
                    print(f"❌ Test failed: {test_method.__name__}")
            except Exception as e:
                print(f"❌ Test error in {test_method.__name__}: {str(e)}")
        
        print("\n" + "=" * 80)
        print("TESTING SUMMARY")
        print("=" * 80)
        print(f"📊 Tests Run: {self.tests_run}")
        print(f"✅ Tests Passed: {self.tests_passed}")
        print(f"❌ Tests Failed: {self.tests_run - self.tests_passed}")
        print(f"📈 Success Rate: {(self.tests_passed / self.tests_run * 100):.1f}%")
        
        return self.tests_passed == self.tests_run

def main():
    tester = PayrollSystemTester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())