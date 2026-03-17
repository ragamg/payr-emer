import { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Skeleton } from '../components/ui/skeleton';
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
import { DollarSign, TrendingUp, Users, FileText } from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer,
  CartesianGrid,
  Legend 
} from 'recharts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="chart-tooltip p-3 rounded-lg">
        <p className="text-sm font-medium text-foreground mb-1">{label}</p>
        {payload.map((entry, index) => (
          <p key={index} className="text-sm" style={{ color: entry.color }}>
            {entry.name}: ${entry.value?.toLocaleString()}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export const Reports = () => {
  const [dashboard, setDashboard] = useState(null);
  const [payrollSummary, setPayrollSummary] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      const [dashboardRes, summaryRes] = await Promise.all([
        axios.get(`${API}/reports/dashboard`),
        axios.get(`${API}/reports/payroll-summary`)
      ]);
      setDashboard(dashboardRes.data);
      setPayrollSummary(summaryRes.data);
    } catch (error) {
      console.error('Failed to fetch reports:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0
    }).format(value || 0);
  };

  const filteredSummary = payrollSummary.filter(s => s.month.startsWith(selectedYear));

  const chartData = [...filteredSummary].reverse().map(item => ({
    month: item.month,
    Gross: item.gross,
    Net: item.net,
    Tax: item.tax
  }));

  const totalGross = filteredSummary.reduce((sum, s) => sum + s.gross, 0);
  const totalNet = filteredSummary.reduce((sum, s) => sum + s.net, 0);
  const totalTax = filteredSummary.reduce((sum, s) => sum + s.tax, 0);
  const totalEmployees = filteredSummary.reduce((sum, s) => sum + s.employees, 0);

  if (loading) {
    return (
      <div className="p-6 md:p-8 space-y-8" data-testid="reports-loading">
        <div className="space-y-2">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-5 w-96" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 space-y-6" data-testid="reports-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">Reports & Analytics</h1>
          <p className="text-muted-foreground">Comprehensive payroll insights and trends</p>
        </div>
        <Select value={selectedYear} onValueChange={setSelectedYear}>
          <SelectTrigger className="w-32" data-testid="year-filter">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[2024, 2025, 2026].map(year => (
              <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="stat-card" data-testid="total-gross-stat">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground font-medium">Total Gross ({selectedYear})</p>
                <p className="text-2xl font-bold tracking-tight font-mono">{formatCurrency(totalGross)}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="stat-card" data-testid="total-net-stat">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground font-medium">Total Net ({selectedYear})</p>
                <p className="text-2xl font-bold tracking-tight font-mono text-green-500">{formatCurrency(totalNet)}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-green-500" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="stat-card" data-testid="total-tax-stat">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground font-medium">Total Tax ({selectedYear})</p>
                <p className="text-2xl font-bold tracking-tight font-mono text-red-400">{formatCurrency(totalTax)}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-red-500/10 flex items-center justify-center">
                <FileText className="w-5 h-5 text-red-500" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="stat-card" data-testid="payroll-runs-stat">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground font-medium">Payroll Runs ({selectedYear})</p>
                <p className="text-2xl font-bold tracking-tight font-mono">{totalEmployees}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center">
                <Users className="w-5 h-5 text-secondary" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Payroll Trend Chart */}
        <Card className="bg-card/50" data-testid="payroll-trend-report">
          <CardHeader>
            <CardTitle className="text-lg">Payroll Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(240 6% 20%)" />
                    <XAxis 
                      dataKey="month" 
                      stroke="hsl(240 5% 45%)" 
                      fontSize={12}
                      tickLine={false}
                    />
                    <YAxis 
                      stroke="hsl(240 5% 45%)" 
                      fontSize={12}
                      tickLine={false}
                      tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="Gross" 
                      stroke="hsl(250 100% 70%)" 
                      strokeWidth={2}
                      dot={{ fill: 'hsl(250 100% 70%)', strokeWidth: 0 }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="Net" 
                      stroke="hsl(150 100% 40%)" 
                      strokeWidth={2}
                      dot={{ fill: 'hsl(150 100% 40%)', strokeWidth: 0 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  No payroll data available for {selectedYear}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Tax Distribution Chart */}
        <Card className="bg-card/50" data-testid="tax-distribution-report">
          <CardHeader>
            <CardTitle className="text-lg">Monthly Tax Collection</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(240 6% 20%)" />
                    <XAxis 
                      dataKey="month" 
                      stroke="hsl(240 5% 45%)" 
                      fontSize={12}
                      tickLine={false}
                    />
                    <YAxis 
                      stroke="hsl(240 5% 45%)" 
                      fontSize={12}
                      tickLine={false}
                      tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar 
                      dataKey="Tax" 
                      fill="hsl(350 100% 60%)" 
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  No tax data available for {selectedYear}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Summary Table */}
      <Card className="bg-card/50" data-testid="monthly-summary-table">
        <CardHeader>
          <CardTitle className="text-lg">Monthly Summary</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredSummary.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No payroll data available for {selectedYear}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="table-cyber">
                <TableHeader>
                  <TableRow>
                    <TableHead>Month</TableHead>
                    <TableHead>Employees</TableHead>
                    <TableHead>Gross Salary</TableHead>
                    <TableHead>Deductions</TableHead>
                    <TableHead>Tax</TableHead>
                    <TableHead>Net Salary</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSummary.map((item) => (
                    <TableRow key={item.month}>
                      <TableCell className="font-medium">{item.month}</TableCell>
                      <TableCell className="font-mono">{item.employees}</TableCell>
                      <TableCell className="font-mono">{formatCurrency(item.gross)}</TableCell>
                      <TableCell className="font-mono text-red-400">-{formatCurrency(item.deductions)}</TableCell>
                      <TableCell className="font-mono text-red-400">-{formatCurrency(item.tax)}</TableCell>
                      <TableCell className="font-mono text-green-400 font-semibold">{formatCurrency(item.net)}</TableCell>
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

export default Reports;
