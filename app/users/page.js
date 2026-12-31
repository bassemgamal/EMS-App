"use client";
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/utils/api';
import Card from '@/components/Card';
import FormField from '@/components/FormField';
import Button from '@/components/Button';
import styles from './page.module.css';

const BASE_URL = 'http://localhost:5001/api/users';

const ROLE_LABELS = {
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

const ROLE_CLASSES = {
  ADMIN: 'badgeAdmin',
  MANAGER: 'badgeManager',
  VIEWER: 'badgeViewer',
  ARCHIVER: 'badgeArchiver',
  DATA_ENTRY: 'badgeArchiver',
  EMPLOYEE_REVIEWER: 'badgeManager',
  ARCHIVE_REVIEWER: 'badgeArchiver',
  APPROVER: 'badgeAdmin',
  SYSTEM_SUPERVISOR: 'badgeAdmin'
};

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_BYTES = 72;

export default function UsersPage() {
  const router = useRouter();
  const { user, hasRole, syncUser } = useAuth();
  const canManageUsers = hasRole(['ADMIN', 'MANAGER', 'SYSTEM_SUPERVISOR']);
  const isAdmin = hasRole(['ADMIN']);
  const isSystemSupervisor = hasRole(['SYSTEM_SUPERVISOR']);
  const actorId = user ? user.id : null;

  const roleOptions = isAdmin
    ? [
        'ADMIN', 'SYSTEM_SUPERVISOR', 'MANAGER', 'VIEWER', 'ARCHIVER',
        'DATA_ENTRY', 'EMPLOYEE_REVIEWER', 'ARCHIVE_REVIEWER', 'APPROVER'
      ]
    : isSystemSupervisor
      ? [
          'SYSTEM_SUPERVISOR', 'MANAGER', 'VIEWER', 'ARCHIVER',
          'DATA_ENTRY', 'EMPLOYEE_REVIEWER', 'ARCHIVE_REVIEWER', 'APPROVER'
        ]
      : [
        'MANAGER', 'VIEWER', 'ARCHIVER', 'DATA_ENTRY',
        'EMPLOYEE_REVIEWER', 'ARCHIVE_REVIEWER', 'APPROVER'
      ];

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ username: '', full_name: '', role: '', password: '' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const [deletingId, setDeletingId] = useState(null);
    const [passwordTarget, setPasswordTarget] = useState(null);
    const [passwordForm, setPasswordForm] = useState({ password: '' });
    const [passwordError, setPasswordError] = useState(null);

  const [success, setSuccess] = useState(null);

  const translateApiError = (status, bodyMessage) => {
    switch (status) {
      case 409:
        return 'اسم المستخدم موجود مسبقاً';
      case 403:
        return 'غير مصرح به لهذه العملية';
      case 404:
        return 'المستخدم غير موجود';
      case 400:
        return bodyMessage && bodyMessage.includes('already exists')
          ? 'اسم المستخدم موجود مسبقاً'
          : 'بيانات غير صالحة أو لم تُنفذ العملية';
      case 401:
        return 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مرة أخرى';
      default:
        return 'حدث خطأ غير متوقع، يرجى المحاولة لاحقاً';
    }
  };

  const resetForm = () => {
    setForm({ username: '', full_name: '', role: '', password: '' });
    setFormError(null);
    setEditing(null);
  };

  const fetchUsers = async () => {
    if (!canManageUsers) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(BASE_URL);
      if (!res.ok) {
        setError(translateApiError(res.status, null));
        setUsers([]);
        return;
      }
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(translateApiError(0, null));
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [canManageUsers]);

  const filteredUsers = users.filter((u) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (u.full_name || '').toLowerCase().includes(q) ||
      (u.username || '').toLowerCase().includes(q)
    );
  });

  const validateForm = (isCreate) => {
    const { username, full_name, role, password } = form;
    const trimmedUsername = String(username || '').trim();
    const trimmedFullName = String(full_name || '').trim();
    if (!trimmedUsername) return 'يرجى إدخال اسم المستخدم';
    if (trimmedUsername.length > 100) return 'اسم المستخدم طويل جداً (الحد الأقصى 100 حروف)';
    if (!trimmedFullName) return 'يرجى إدخال الاسم الكامل';
    if (trimmedFullName.length > 255) return 'الاسم الكامل طويل جداً (الحد الأقصى 255 حروف)';
    if (!role || !roleOptions.includes(role)) return 'يرجى اختيار دور صالح';
    if (isCreate) {
      if (!password) return 'يرجى إدخال كلمة المرور';
      if (password.length < PASSWORD_MIN_LENGTH) return `كلمة المرور قصيرة جداً (الحد الأدنى ${PASSWORD_MIN_LENGTH} حروف)`;
      if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) return 'كلمة المرور طويلة جداً (الحد الأقصى 72 بايت)';
    }
    if (editing && editing.id === actorId && role !== 'ADMIN' && user && user.role === 'ADMIN') {
      return 'لا يمكنك تخفيض دورك الخاص من مدير نظام';
    }
    return null;
  };

  const openCreate = () => {
    if (!canManageUsers) return;
    resetForm();
    setShowForm(true);
  };

  const openEdit = (u) => {
    if (!canManageUsers) return;
    setForm({ username: u.username || '', full_name: u.full_name || '', role: u.role || '', password: '' });
    setEditing(u);
    setFormError(null);
    setShowForm(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const isCreate = !editing;
    const err = validateForm(isCreate);
    if (err) { setFormError(err); return; }
    setSaving(true);
    setFormError(null);
    try {
      if (isCreate) {
        const res = await apiFetch(BASE_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: form.username.trim(),
            password: form.password,
            full_name: form.full_name.trim(),
            role: form.role
          })
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          setFormError(translateApiError(res.status, body.message));
          return;
        }
        setSuccess('تمت إضافة المستخدم بنجاح');
      } else {
        const res = await apiFetch(`${BASE_URL}/${editing.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: form.username.trim(),
            full_name: form.full_name.trim(),
            role: form.role
          })
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          setFormError(translateApiError(res.status, body.message));
          return;
        }
        const updated = await res.json();
        setSuccess('تم تحديث المستخدم بنجاح');
        if (editing.id === actorId && syncUser) {
          syncUser({ id: updated.id, username: updated.username, role: updated.role, full_name: updated.full_name });
        } else if (editing.id === actorId) {
          router.refresh();
        }
      }
      setShowForm(false);
      fetchUsers();
    } catch (err) {
      setFormError(translateApiError(0, null));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!isAdmin) return;
    const target = users.find((u) => u.id === id);
    if (!window.confirm(`هل أنت متأكد من حذف هذا المستخدم؟\n${target ? target.full_name : ''}`)) return;
    setDeletingId(id);
    try {
      const res = await apiFetch(`${BASE_URL}/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        alert(translateApiError(res.status, body.message));
        return;
      }
      alert('تم حذف المستخدم بنجاح');
      fetchUsers();
    } catch (err) {
      alert(translateApiError(0, null));
    } finally {
      setDeletingId(null);
    }
  };

  const openPasswordReset = (id) => {
    if (!canManageUsers) return;
    setPasswordTarget(id);
    setPasswordForm({ password: '' });
    setPasswordError(null);
  };

  const handlePasswordReset = async (e) => {
    e.preventDefault();
    if (!passwordTarget) return;
    const { password } = passwordForm;
    if (!password) { setPasswordError('يرجى إدخال كلمة المرور'); return; }
    if (password.length < PASSWORD_MIN_LENGTH) { setPasswordError(`كلمة المرور قصيرة جداً (الحد الأدنى ${PASSWORD_MIN_LENGTH} حروف)`); return; }
    if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) { setPasswordError('كلمة المرور طويلة جداً'); return; }
    setPasswordError(null);
    try {
      const res = await apiFetch(`${BASE_URL}/${passwordTarget}/password`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setPasswordError(translateApiError(res.status, body.message));
        return;
      }
      alert('تم إعادة تعيين كلمة المرور بنجاح');
      setPasswordTarget(null);
      fetchUsers();
    } catch (err) {
      setPasswordError(translateApiError(0, null));
    }
  };

  const roleBadge = (role) => (
    <span className={`${styles.roleBadge} ${ROLE_CLASSES[role] || ''}`}>
      {ROLE_LABELS[role] || role}
    </span>
  );

  const formatDate = (value) => {
    if (!value) return '-';
    return new Date(value).toLocaleDateString('ar-EG');
  };

  if (!canManageUsers) {
    return (
      <div className={styles.container}>
        <header className={styles.header}>
          <div>
            <h1>إدارة المستخدمين</h1>
            <p>الصفحة مخصصة لمديري النظام والمديرين فقط.</p>
          </div>
        </header>
        <Card title="إدارة المستخدمين">
          <div className={styles.restricted}>
            <p>لا تملك صلاحية عرض هذه الصفحة (دور المشاهد).</p>
            <p>يرجى تسجيل الدخول بحساب مدير نظام أو مدير للوصول إلى إدارة المستخدمين.</p>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <h1>إدارة المستخدمين</h1>
          <p>إدارة حسابات النظام، الأدوار، وكلمات المرور.</p>
        </div>
        <Button onClick={openCreate} variant="primary" size="md" disabled={saving}>
          {saving ? 'جاري الحفظ...' : '+ إضافة مستخدم'}
        </Button>
      </header>

          {error && (
        <div className={styles.errorBanner}>
          {error}
          <Button variant="outline" size="md" onClick={fetchUsers}>محاولة مرة أخرى</Button>
        </div>
      )}

      {success && (
        <div className={styles.successBanner}>
          {success}
          <Button variant="outline" size="md" onClick={() => setSuccess(null)}>تم</Button>
        </div>
      )}

      <Card>
        <form onSubmit={(e) => e.preventDefault()} className={styles.toolbar}>
          <input
            type="text"
            placeholder="بحث بالاسم أو اسم المستخدم..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={styles.searchInput}
          />
          <Button type="button" variant="outline" size="md" onClick={fetchUsers} disabled={loading}>
            تحديث
          </Button>
        </form>

        {loading ? (
          <div className={styles.loading}>جاري تحميل المستخدمين...</div>
        ) : (
          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>الاسم الكامل</th>
                  <th>اسم المستخدم</th>
                  <th>الدور</th>
                  <th>تاريخ الإنشاء</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.length > 0 ? filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td>{u.full_name || '-'}</td>
                    <td>{u.username}</td>
                    <td>{roleBadge(u.role)}</td>
                    <td>{formatDate(u.created_at)}</td>
                    <td className={styles.actions}>
                      <Button variant="success" size="sm" onClick={() => openEdit(u)} disabled={saving}>
                        تعديل
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => openPasswordReset(u.id)} disabled={saving}>
                        إعادة تعيين كلمة المرور
                      </Button>
                      {isAdmin && (
                        <Button variant="danger" size="sm" onClick={() => handleDelete(u.id)} disabled={saving || deletingId === u.id}>
                          حذف
                        </Button>
                      )}
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan="5" className={styles.noData}>لا يوجد مستخدمين</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {showForm && (
        <div className={styles.modalOverlay} onClick={(e) => e.target === e.currentTarget && setShowForm(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h2>{editing ? 'تعديل مستخدم' : 'إضافة مستخدم جديد'}</h2>
            <form onSubmit={handleSave} className={styles.addForm}>
              <div className={styles.formGrid}>
                <FormField
                  label="اسم المستخدم"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  required
                  maxLength="100"
                />
                <FormField
                  label="الاسم الكامل"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  required
                  maxLength="255"
                />
                <FormField
                  type="select"
                  label="الدور"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  options={roleOptions.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
                  required
                />
                {editing ? null : (
                  <FormField
                    type="password"
                    label="كلمة المرور"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    required
                    placeholder={`حد أدنى ${PASSWORD_MIN_LENGTH} حروف`}
                  />
                )}
              </div>
              {formError && <div className={styles.formError}>{formError}</div>}
              <div className={styles.modalActions}>
                <Button type="submit" variant="primary" size="md" disabled={saving}>
                  {saving ? 'جاري الحفظ...' : editing ? 'تعديل' : 'إضافة'}
                </Button>
                <Button type="button" variant="outline" size="md" onClick={() => setShowForm(false)}>إلغاء</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {passwordTarget && (
        <div className={styles.modalOverlay} onClick={(e) => e.target === e.currentTarget && setPasswordTarget(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h2>إعادة تعيين كلمة المرور</h2>
            <form onSubmit={handlePasswordReset} className={styles.addForm}>
              <div className={styles.formGrid}>
                <FormField
                  type="password"
                  label="كلمة المرور الجديدة"
                  value={passwordForm.password}
                  onChange={(e) => setPasswordForm({ ...passwordForm, password: e.target.value })}
                  required
                  placeholder={`حد أدنى ${PASSWORD_MIN_LENGTH} حروف`}
                />
              </div>
              {passwordError && <div className={styles.formError}>{passwordError}</div>}
              <div className={styles.modalActions}>
                <Button type="submit" variant="primary" size="md" disabled={saving}>
                  {saving ? 'جاري الحفظ...' : 'إعادة التعيين'}
                </Button>
                <Button type="button" variant="outline" size="md" onClick={() => setPasswordTarget(null)}>إلغاء</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
