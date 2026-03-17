import { useState, useEffect } from 'react';
import axios from 'axios';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table';
import { Badge } from '../components/ui/badge';
import { Skeleton } from '../components/ui/skeleton';
import { toast } from 'sonner';
import { Plus, DollarSign, FileText, CreditCard, Loader2, CheckCircle } from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const initialFormData = {
  employee_id: '',
  month: new Date().toISOString().slice(0, 7),
  basic_salary: '',
  allowances: '0',
  deductions: '0',
  tax: '0',
  bonus: '0',
  overtime_hours: '0',
  overtime_rate: '0'
};

export const Payroll = () => {
  const [payrolls, setPayrolls] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState(initialFormData);
  const [submitting, setSubmitting] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [payrollRes, employeesRes] = await Promise.all([
        axios.get(`${API}/payroll`),
        axios.get(`${API}/employees`)
      ]);
      setPayrolls(payrollRes.data);
      setEmployees(employeesRes.data.filter(e => e.status === 'active'));
    } catch (error) {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const payload = {
        ...formData,
        basic_salary: parseFloat(formData.basic_salary),
        allowances: parseFloat(formData.allowances) || 0,
        deductions: parseFloat(formData.deductions) || 0,
        tax: parseFloat(formData.tax) || 0,
        bonus: parseFloat(formData.bonus) || 0,
        overtime_hours: parseFloat(formData.overtime_hours) || 0,
        overtime_rate: parseFloat(formData.overtime_rate) || 0
      };

      await axios.post(`${API}/payroll`, payload);
      toast.success('Payroll record created successfully');
      setDialogOpen(false);
      setFormData(initialFormData);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (payrollId, newStatus) => {
    try {
      await axios.put(`${API}/payroll/${payrollId}/status?status=${newStatus}`);
      toast.success(`Payroll ${newStatus === 'paid' ? 'marked as paid' : 'processed'}`);
      fetchData();
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const handleEmployeeSelect = (employeeId) => {
    const employee = employees.find(e => e.id === employeeId);
    if (employee) {
      setFormData({
        ...formData,
        employee_id: employeeId,
        basic_salary: employee.base_salary.toString()
      });
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0
    }).format(value);
  };

  const filteredPayrolls = selectedMonth
    ? payrolls.filter(p => p.month === selectedMonth)
    : payrolls;

  const totalPayroll = filteredPayrolls.reduce((sum, p) => sum + p.net_salary, 0);
  const totalTax = filteredPayrolls.reduce((sum, p) => sum + p.tax, 0);
  const paidCount = filteredPayrolls.filter(p => p.status === 'paid').length;

  const getStatusBadge = (status) => {
    const styles = {
      draft: 'badge-pending',
      processed: 'bg-blue-500/10 text-blue-500 border border-blue-500/20',
      paid: 'badge-active'
    };
    return <Badge className={styles[status] || 'badge-inactive'}>{status}</Badge>;
  };

  return (
    <div className="p-6 md:p-8 space-y-6" data-testid="payroll-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">Payroll</h1>
          <p className="text-muted-foreground">Manage salary, deductions, and payslips</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setFormData(initialFormData);
        }}>
          <DialogTrigger asChild>
            <Button className="glow-primary-hover" data-testid="create-payroll-btn">
              <Plus className="w-4 h-4 mr-2" />
              Create Payroll
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg" data-testid="payroll-dialog">
            <DialogHeader>
              <DialogTitle>Create Payroll Record</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Employee</Label>
                  <Select
                    value={formData.employee_id}
                    onValueChange={handleEmployeeSelect}
                  >
                    <SelectTrigger data-testid="payroll-employee-select">
                      <SelectValue placeholder="Select employee" />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.map(emp => (
                        <SelectItem key={emp.id} value={emp.id}>
                          {emp.name} - {emp.department}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Month</Label>
                  <Input
                    type="month"
                    value={formData.month}
                    onChange={(e) => setFormData({ ...formData, month: e.target.value })}
                    required
                    data-testid="payroll-month-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Basic Salary ($)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.basic_salary}
                    onChange={(e) => setFormData({ ...formData, basic_salary: e.target.value })}
                    required
                    data-testid="payroll-salary-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Allowances ($)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.allowances}
                    onChange={(e) => setFormData({ ...formData, allowances: e.target.value })}
                    data-testid="payroll-allowances-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Deductions ($)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.deductions}
                    onChange={(e) => setFormData({ ...formData, deductions: e.target.value })}
                    data-testid="payroll-deductions-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Tax ($)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.tax}
                    onChange={(e) => setFormData({ ...formData, tax: e.target.value })}
                    data-testid="payroll-tax-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Bonus ($)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.bonus}
                    onChange={(e) => setFormData({ ...formData, bonus: e.target.value })}
                    data-testid="payroll-bonus-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Overtime Hours</Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.overtime_hours}
                    onChange={(e) => setFormData({ ...formData, overtime_hours: e.target.value })}
                    data-testid="payroll-overtime-input"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Overtime Rate ($/hr)</Label>
                <Input
                  type="number"
                  min="0"
                  value={formData.overtime_rate}
                  onChange={(e) => setFormData({ ...formData, overtime_rate: e.target.value })}
                  data-testid="payroll-rate-input"
                />
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting} data-testid="payroll-submit-btn">
                  {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Create Payroll
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card className="bg-card/50" data-testid="total-payroll-stat">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Payroll</p>
              <p className="text-xl font-bold font-mono">{formatCurrency(totalPayroll)}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/50" data-testid="total-tax-stat">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-red-500/10 flex items-center justify-center">
              <FileText className="w-5 h-5 text-red-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Tax</p>
              <p className="text-xl font-bold font-mono">{formatCurrency(totalTax)}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/50" data-testid="records-stat">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-secondary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Records</p>
              <p className="text-xl font-bold font-mono">{filteredPayrolls.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/50" data-testid="paid-stat">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-green-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Paid</p>
              <p className="text-xl font-bold font-mono">{paidCount}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter & Table */}
      <Card className="bg-card/50" data-testid="payroll-table-card">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <CardTitle>Payroll Records</CardTitle>
            <div className="flex items-center gap-4">
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger className="w-40" data-testid="payroll-filter-month">
                  <SelectValue placeholder="All months" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All months</SelectItem>
                  {[...new Set(payrolls.map(p => p.month))].sort().reverse().map(month => (
                    <SelectItem key={month} value={month}>{month}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : filteredPayrolls.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground" data-testid="no-payroll">
              No payroll records found. Create your first payroll!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="table-cyber">
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Month</TableHead>
                    <TableHead>Gross</TableHead>
                    <TableHead>Deductions</TableHead>
                    <TableHead>Net Salary</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPayrolls.map((payroll) => (
                    <TableRow key={payroll.id} data-testid={`payroll-row-${payroll.id}`}>
                      <TableCell className="font-medium">{payroll.employee_name}</TableCell>
                      <TableCell>{payroll.month}</TableCell>
                      <TableCell className="font-mono">{formatCurrency(payroll.gross_salary)}</TableCell>
                      <TableCell className="font-mono text-red-400">
                        -{formatCurrency(payroll.deductions + payroll.tax)}
                      </TableCell>
                      <TableCell className="font-mono text-green-400 font-semibold">
                        {formatCurrency(payroll.net_salary)}
                      </TableCell>
                      <TableCell>{getStatusBadge(payroll.status)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {payroll.status === 'draft' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleStatusUpdate(payroll.id, 'processed')}
                              data-testid={`process-payroll-${payroll.id}`}
                            >
                              Process
                            </Button>
                          )}
                          {payroll.status === 'processed' && (
                            <Button
                              size="sm"
                              onClick={() => handleStatusUpdate(payroll.id, 'paid')}
                              className="bg-green-600 hover:bg-green-700"
                              data-testid={`pay-payroll-${payroll.id}`}
                            >
                              <CreditCard className="w-3 h-3 mr-1" />
                              Pay
                            </Button>
                          )}
                          {payroll.status === 'paid' && (
                            <span className="text-xs text-muted-foreground">Completed</span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Payroll;
