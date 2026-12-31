"use client";

import { Fragment, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/utils/api';
import Card from '@/components/Card';
import Button from '@/components/Button';
import styles from './page.module.css';

const BASE_URL = 'http://localhost:5001/api/activity-log';

const actionLabels = {
  'auth.login.success': 'تسجيل دخول ناجح',
  'auth.login.failed': 'محاولة تسجيل دخول فاشلة',
  'user.create': 'إضافة مستخدم',
  'user.update': 'تعديل مستخدم',
  'user.role-change': 'تغيير دور مستخدم',
  'user.delete': 'حذف مستخدم',
  'user.password-reset': 'تغيير كلمة مرور',
  'change-request.submit': 'إرسال طلب تغيير',
  'change-request.start-review': 'بدء مراجعة طلب',
  'change-request.request-change': 'طلب تعديل على طلب',
  'change-request.approve': 'اعتماد طلب',
  'change-request.reject': 'رفض طلب',
  'change-request.withdraw': 'سحب طلب',
  'change-request.cancel': 'إلغاء طلب',
  'employee.create': 'إضافة موظف',
  'employee.update': 'تعديل موظف',
  'employee.delete': 'حذف موظف',
  'grade.create': 'إضافة درجة',
  'grade.update': 'تعديل درجة',
  'grade.delete': 'حذف درجة'
};

const roleLabels = {
  ADMIN: 'مدير نظام',
  MANAGER: 'مدير',
  VIEWER: 'مشاهد',
  ARCHIVER: 'موظف أرشيف',
  DATA_ENTRY: 'مدخل بيانات',
  EMPLOYEE_REVIEWER: 'مراجع موظفين',
  ARCHIVE_REVIEWER: 'مراجع أرشيف',
  APPROVER: 'مدير موافقات',
  SYSTEM_SUPERVISOR: 'مشرف نظام'
};

const entityLabels = {
  user: 'مستخدم',
  employee: 'موظف',
  'job-details': 'بيانات الوظيفة',
  grades: 'الدرجات الوظيفية',
  'grade-history': 'سجل الترقيات',
  leaves: 'الإجازات',
  appointments: 'التعيينات والتأمينات',
  transfers: 'الحالة الوظيفية',
  qualifications: 'المؤهلات',
  performance: 'تقييم الأداء',
  rewards: 'المكافآت',
  penalties: 'الجزاءات',
  actions: 'الإجراءات',
  'financial-declarations': 'الذمة المالية',
  courses: 'الدورات'
};

const formatDate = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
};

const formatJson = (value) => {
  if (value == null) return 'لا يوجد';
  if (typeof value === 'string') {
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }
  return JSON.stringify(value, null, 2);
};

const formatTarget = (item) => {
  if (item.employee_name) return `موظف: ${item.employee_name}`;
  if (item.entity_type) {
    const entity = entityLabels[item.entity_type] || item.entity_type;
    return item.entity_id ? `${entity} رقم ${item.entity_id}` : entity;
  }
  return 'النظام';
};

const formatReference = (item) => item.reference_id ? `طلب رقم ${item.reference_id}` : '-';

export default function ActivityLogPage() {
  const router = useRouter();
  const { hasRole } = useAuth();
  const canView = hasRole(['ADMIN', 'MANAGER']);
  const [filters, setFilters] = useState({
    from: '',
    to: '',
    action: '',
    actorName: '',
    role: '',
    employeeName: '',
    status: '',
    referenceId: '',
    search: ''
  });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [data, setData] = useState({ items: [], total: 0, totalPages: 0 });
  const [expanded, setExpanded] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchLogs = async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== '') params.set(key, value);
    });
    params.set('page', String(page));
    params.set('limit', String(limit));
    try {
      const res = await apiFetch(`${BASE_URL}?${params.toString()}`);
      if (!res.ok) {
        setError(res.status === 403 ? 'غير مصرح لك بعرض سجل الأنشطة' : 'تعذر تحميل سجل الأنشطة');
        setData({ items: [], total: 0, totalPages: 0 });
        return;
      }
      setData(await res.json());
    } catch {
      setError('تعذر الاتصال بخادم السجلات');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!canView) {
      router.replace('/');
      return;
    }
    fetchLogs();
  }, [canView, page, limit]);

  const updateFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const applyFilters = (event) => {
    event.preventDefault();
    setPage(1);
    fetchLogs();
  };

  const download = async (format) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== '') params.set(key, value);
    });
    const res = await apiFetch(`${BASE_URL}/export/${format}?${params.toString()}`);
    if (!res.ok) {
      setError('تعذر تصدير السجل');
      return;
    }
    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="?([^";]+)"?/);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = match ? match[1] : `activity-log.${format === 'xlsx' ? 'xlsx' : 'csv'}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={styles.page}>
      <Card title="سجل الأنشطة والحركات">
        <form className={styles.toolbar} onSubmit={applyFilters}>
          <label className={styles.field}>من
            <input type="date" value={filters.from} onChange={(event) => updateFilter('from', event.target.value)} />
          </label>
          <label className={styles.field}>إلى
            <input type="date" value={filters.to} onChange={(event) => updateFilter('to', event.target.value)} />
          </label>
          <label className={styles.field}>نوع الحركة
            <select value={filters.action} onChange={(event) => updateFilter('action', event.target.value)}>
              <option value="">كل الحركات</option>
              {Object.entries(actionLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label className={styles.field}>اسم المستخدم
            <input value={filters.actorName} onChange={(event) => updateFilter('actorName', event.target.value)} />
          </label>
          <label className={styles.field}>دور المستخدم
            <select value={filters.role} onChange={(event) => updateFilter('role', event.target.value)}>
              <option value="">كل الأدوار</option>
              {Object.entries(roleLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label className={styles.field}>اسم الموظف
            <input value={filters.employeeName} onChange={(event) => updateFilter('employeeName', event.target.value)} />
          </label>
          <label className={styles.field}>النتيجة
            <select value={filters.status} onChange={(event) => updateFilter('status', event.target.value)}>
              <option value="">الكل</option>
              <option value="success">نجاح</option>
              <option value="failure">فشل</option>
            </select>
          </label>
          <label className={styles.field}>رقم الطلب أو المرجع
            <input value={filters.referenceId} onChange={(event) => updateFilter('referenceId', event.target.value)} />
          </label>
          <label className={styles.field}>بحث عام
            <input value={filters.search} onChange={(event) => updateFilter('search', event.target.value)} />
          </label>
          <label className={styles.field}>عدد الصفوف
            <select value={limit} onChange={(event) => setLimit(Number(event.target.value))}>
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </select>
          </label>
        </form>

        <div className={styles.actions}>
          <Button type="button" onClick={applyFilters}>تطبيق الفلاتر</Button>
          <Button type="button" onClick={() => download('csv')}>تصدير CSV</Button>
          <Button type="button" onClick={() => download('xlsx')}>تصدير Excel</Button>
          <Button type="button" onClick={() => window.print()}>طباعة / PDF</Button>
        </div>

        {error && <div className={styles.empty}>{error}</div>}

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>التاريخ</th>
                <th>المستخدم</th>
                <th>الدور</th>
                <th>الحركة</th>
                <th>الموظف / الجهة</th>
                <th>المرجع</th>
                <th>النتيجة</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <Fragment key={`activity-${item.activity_id}`}>
                  <tr className={styles.row} onClick={() => setExpanded(expanded === item.activity_id ? null : item.activity_id)}>
                    <td>{formatDate(item.created_at)}</td>
                    <td>{item.actor_name || item.actor_username || 'النظام'}</td>
                    <td>{roleLabels[item.display_role || item.actor_role] || item.display_role || item.actor_role || '-'}</td>
                    <td>
                      {actionLabels[item.action] || item.action}
                      {item.is_sensitive ? <span className={styles.sensitive}>حساس</span> : null}
                    </td>
                    <td>{formatTarget(item)}</td>
                    <td>{formatReference(item)}</td>
                    <td><span className={item.status === 'failure' ? styles.failure : styles.success}>{item.status === 'failure' ? 'فشل' : 'نجاح'}</span></td>
                  </tr>
                  {expanded === item.activity_id && (
                    <tr>
                      <td colSpan="7" className={styles.detail}>
                        <strong>المرجع:</strong> {formatReference(item)} | <strong>سبب الحركة:</strong> {item.reason || '-'} | <strong>نوع الجلسة:</strong> {item.session_id || 'غير مسجل'}
                        <div><strong>القيم القديمة:</strong><pre className={styles.json}>{formatJson(item.old_values)}</pre></div>
                        <div><strong>القيم الجديدة:</strong><pre className={styles.json}>{formatJson(item.new_values)}</pre></div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>

        {!loading && data.items.length === 0 && <div className={styles.empty}>لا توجد حركات مطابقة للفلاتر.</div>}
        {loading && <div className={styles.empty}>جار تحميل السجل...</div>}

        {data.totalPages > 0 && (
          <div className={styles.pagination}>
            <Button type="button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>السابق</Button>
            <span>صفحة {page} من {data.totalPages} — إجمالي {data.total}</span>
            <Button type="button" disabled={page >= data.totalPages} onClick={() => setPage((current) => current + 1)}>التالي</Button>
          </div>
        )}
      </Card>
    </div>
  );
}
