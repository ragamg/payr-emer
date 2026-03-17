import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Skeleton } from '../components/ui/skeleton';
import { 
  Users, 
  DollarSign, 
  Calendar, 
  FileText,
  TrendingUp,
  TrendingDown,
  Clock
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const StatCard = ({ title, value, subtitle, icon: Icon, trend, trendValue, className = '' }) => (
  <Card className={`stat-card card-hover ${className}`} data-testid={`stat-${title.toLowerCase().replace(/\s/g, '-')}`}>
    <CardContent className="p-6">
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground font-medium">{title}</p>
          <p className="text-3xl font-bold tracking-tight font-mono">{value}</p>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20">
          <Icon className="w-6 h-6 text-primary" />
        </div>
      </div>
      {trend && (
        <div className={`mt-4 flex items-center gap-1 text-sm ${trend === 'up' ? 'text-green-500' : 'text-red-500'}`}>
          {trend === 'up' ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
          <span>{trendValue}</span>
        </div>
      )}
    </CardContent>
  </Card>
);

const COLORS = ['#7c3aed', '#10b981', '#00bcd4', '#f59e0b', '#ef4444'];

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="chart-tooltip p-3">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="text-sm text-primary font-mono">${payload[0].value?.toLocaleString()}</p>
      </div>
    );
  }
  return null;
};

export const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardStats();
  }, []);

  const fetchDashboardStats = async () => {
    try {
      const response = await axios.get(`${API}/reports/dashboard`);
      setStats(response.data);
    } catch (error) {
      console.error('Failed to fetch dashboard stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value || 0);
  };

  if (loading) {
    return (
      <div className="p-6 md:p-8 space-y-8" data-testid="dashboard-loading">
        <div className="space-y-2">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-5 w-96" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  const departmentData = stats?.employees?.departments || [];
  const payrollTrend = stats?.payroll?.trend || [];

  return (
    <div className="p-6 md:p-8 space-y-8" data-testid="dashboard">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tight">
          Welcome back, <span className="text-primary">{user?.name?.split(' ')[0]}</span>
        </h1>
        <p className="text-muted-foreground text-lg">
          Here's what's happening with your payroll today.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Employees"
          value={stats?.employees?.total || 0}
          subtitle={`${stats?.employees?.active || 0} active`}
          icon={Users}
        />
        <StatCard
          title="Monthly Payroll"
          value={formatCurrency(stats?.payroll?.total)}
          subtitle={`${stats?.payroll?.processed || 0} processed`}
          icon={DollarSign}
        />
        <StatCard
          title="Tax Collected"
          value={formatCurrency(stats?.payroll?.tax)}
          subtitle={`For ${stats?.payroll?.current_month}`}
          icon={TrendingUp}
        />
        <StatCard
          title="Pending Leaves"
          value={stats?.leaves?.pending || 0}
          subtitle="Awaiting approval"
          icon={FileText}
        />
      </div>

      {/* Attendance Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-card/50 border-border" data-testid="attendance-today">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-green-500/10 flex items-center justify-center border border-green-500/20">
              <Calendar className="w-7 h-7 text-green-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Present Today</p>
              <p className="text-2xl font-bold font-mono">{stats?.attendance?.present || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border" data-testid="attendance-absent">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-red-500/10 flex items-center justify-center border border-red-500/20">
              <Calendar className="w-7 h-7 text-red-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Absent Today</p>
              <p className="text-2xl font-bold font-mono">{stats?.attendance?.absent || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border" data-testid="current-time">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20">
              <Clock className="w-7 h-7 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Current Date</p>
              <p className="text-lg font-medium">{stats?.attendance?.date || new Date().toISOString().split('T')[0]}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Payroll Trend Chart */}
        <Card className="lg:col-span-8 bg-card/50 border-border" data-testid="payroll-trend-chart">
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Payroll Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              {payrollTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={payrollTrend}>
                    <XAxis 
                      dataKey="month" 
                      stroke="hsl(240 5% 45%)" 
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis 
                      stroke="hsl(240 5% 45%)" 
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar 
                      dataKey="total" 
                      fill="hsl(250 100% 70%)" 
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  No payroll data available yet
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Department Distribution */}
        <Card className="lg:col-span-4 bg-card/50 border-border" data-testid="department-chart">
          <CardHeader>
            <CardTitle className="text-lg font-semibold">By Department</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              {departmentData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={departmentData}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={100}
                      innerRadius={60}
                      paddingAngle={2}
                    >
                      {departmentData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ 
                        background: 'hsl(240 6% 10%)', 
                        border: '1px solid hsl(240 6% 20%)',
                        borderRadius: '8px'
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  No department data available
                </div>
              )}
            </div>
            {departmentData.length > 0 && (
              <div className="mt-4 space-y-2">
                {departmentData.map((dept, index) => (
                  <div key={dept.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: COLORS[index % COLORS.length] }}
                      />
                      <span className="text-muted-foreground">{dept.name}</span>
                    </div>
                    <span className="font-mono">{dept.count}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
