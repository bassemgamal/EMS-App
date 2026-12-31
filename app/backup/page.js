"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/utils/api';
import Card from '@/components/Card';
import Button from '@/components/Button';
import styles from './page.module.css';

const formatDate = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
};

const formatSize = (size) => {
  if (!size) return '0 بايت';
  if (size < 1024) return `${size} بايت`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} كيلوبايت`;
  return `${(size / 1024 / 1024).toFixed(1)} ميجابايت`;
};

export default function BackupPage() {
  const router = useRouter();
  const { hasRole } = useAuth();
  const canManage = hasRole(['ADMIN']);
  const [settings, setSettings] = useState(null);
  const [records, setRecords] = useState([]);
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [selectedTables, setSelectedTables] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [statusRes, recordsRes] = await Promise.all([
        apiFetch('/api/backup/status'),
        apiFetch('/api/backup/records')
      ]);
      if (!statusRes.ok) throw new Error(statusRes.status === 403 ? 'غير مصرح لك بإدارة النسخ الاحتياطي' : 'تعذر تحميل حالة النسخ');
      if (!recordsRes.ok) throw new Error('تعذر تحميل سجل النسخ');
      const statusData = await statusRes.json();
      setStatus(statusData);
      setSettings(statusData.settings);
      setRecords(await recordsRes.json());
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!canManage) {
      router.replace('/');
      return;
    }
    load();
  }, [canManage]);

  const updateSetting = (key, value) => {
    setSettings((current) => ({ ...current, [key]: value }));
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    setLoading(true);
    setMessage('');
    setError('');
    try {
      const res = await apiFetch('/api/backup/settings', {
        method: 'PUT',
        body: JSON.stringify(settings)
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'تعذر حفظ الإعدادات');
      }
      setSettings(await res.json());
      setMessage('تم حفظ إعدادات النسخ الاحتياطي وتطبيق الجدولة.');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setLoading(false);
    }
  };

  const createBackup = async () => {
    setLoading(true);
    setMessage('');
    setError('');
    try {
      const res = await apiFetch('/api/backup/create', {
        method: 'POST',
        body: JSON.stringify(settings || {})
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'تعذر إنشاء النسخة الاحتياطية');
      }
      setMessage('تم إنشاء النسخة الاحتياطية والتحقق منها بنجاح.');
      await load();
    } catch (createError) {
      setError(createError.message);
    } finally {
      setLoading(false);
    }
  };

  const downloadBackup = async (record) => {
    setError('');
    try {
      const res = await apiFetch(`/api/backup/records/${record.backup_id}/download`);
      if (!res.ok) throw new Error('تعذر تنزيل النسخة الاحتياطية');
      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') || '';
      const match = disposition.match(/filename="?([^";]+)"?/);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = match ? decodeURIComponent(match[1]) : record.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (downloadError) {
      setError(downloadError.message);
    }
  };

  const deleteBackup = async (record) => {
    if (!window.confirm(`هل تريد حذف النسخة «${record.name}» نهائيًا؟`)) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch(`/api/backup/records/${record.backup_id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('تعذر حذف النسخة');
      setMessage('تم حذف النسخة الاحتياطية.');
      await load();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setLoading(false);
    }
  };

  const restoreBackup = async (record, mode) => {
    const firstWarning = mode === 'full'
      ? 'سيتم استبدال قاعدة البيانات بالكامل بهذه النسخة. هل تريد المتابعة؟'
      : 'سيتم استبدال بيانات الجداول المحددة بهذه النسخة. هل تريد المتابعة؟';
    if (!window.confirm(firstWarning)) return;
    if (!window.confirm('تأكيد نهائي: تأكد من وجود نسخة أمان حديثة قبل الاسترجاع. المتابعة تستبدل البيانات الحالية.')) return;

    setLoading(true);
    setMessage('');
    setError('');
    try {
      const tables = selectedTables
        .split(',')
        .map((table) => table.trim())
        .filter(Boolean);
      const res = await apiFetch(`/api/backup/records/${record.backup_id}/restore`, {
        method: 'POST',
        body: JSON.stringify({ mode, tables })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'تعذر استرجاع النسخة');
      }
      setMessage(mode === 'full' ? 'تمت عملية الاسترجاع الكامل بنجاح.' : 'تمت عملية الاسترجاع الانتقائي بنجاح.');
    } catch (restoreError) {
      setError(restoreError.message);
    } finally {
      setLoading(false);
    }
  };

  if (!canManage) return null;

  return (
    <div className={styles.page}>
      {message && <div className={styles.message}>{message}</div>}
      {error && <div className={styles.error}>{error}</div>}

      <Card title="حالة النسخ الاحتياطي">
        <div className={styles.statusCard}>
          <div className={styles.statusItem}>
            <strong>الحالة</strong>
            <span>{status?.running ? 'عملية قيد التنفيذ' : 'جاهز'}</span>
          </div>
          <div className={styles.statusItem}>
            <strong>الجدولة</strong>
            <span>{status?.nextRun || 'غير مجدول'}</span>
          </div>
          <div className={styles.statusItem}>
            <strong>عدد النسخ</strong>
            <span>{records.length}</span>
          </div>
          <div className={styles.statusItem}>
            <strong>آخر نسخة ناجحة</strong>
            <span>{formatDate(records.find((record) => record.status === 'completed')?.created_at)}</span>
          </div>
        </div>
      </Card>

      {settings && (
        <Card title="الإعدادات الدائمة">
          <form onSubmit={saveSettings}>
            <div className={styles.grid}>
              <label className={styles.field}>تفعيل النسخ التلقائي
                <select value={settings.enabled ? '1' : '0'} onChange={(event) => updateSetting('enabled', event.target.value === '1')}>
                  <option value="1">مفعل</option>
                  <option value="0">معطل</option>
                </select>
              </label>
              <label className={styles.field}>التكرار
                <select value={settings.frequency} onChange={(event) => updateSetting('frequency', event.target.value)}>
                  <option value="daily">يومي</option>
                  <option value="weekly">أسبوعي</option>
                  <option value="monthly">شهري</option>
                  <option value="custom">فاصل زمني مخصص</option>
                </select>
              </label>
              <label className={styles.field}>وقت التشغيل
                <input type="time" value={settings.schedule_time || '02:00'} onChange={(event) => updateSetting('schedule_time', event.target.value)} />
              </label>
              {settings.frequency === 'custom' && (
                <label className={styles.field}>الفاصل بالدقائق
                  <input type="number" min="5" value={settings.custom_interval_minutes || 60} onChange={(event) => updateSetting('custom_interval_minutes', Number(event.target.value))} />
                </label>
              )}
              <label className={styles.field}>وجهة الحفظ
                <select value={settings.destination} onChange={(event) => updateSetting('destination', event.target.value)}>
                  <option value="local">الخادم المحلي</option>
                  <option value="network">مجلد شبكة داخلي</option>
                  <option value="removable">قرص خارجي</option>
                  <option value="multiple">عدة وجهات</option>
                </select>
              </label>
              <label className={styles.field}>مسار الوجهة المطلق
                <input value={settings.destination_path || ''} placeholder="مثال: D:\\EMS-Backups" onChange={(event) => updateSetting('destination_path', event.target.value)} />
              </label>
              <label className={styles.field}>تنسيق النسخة
                <select value={settings.format} onChange={(event) => updateSetting('format', event.target.value)}>
                  <option value="sql">SQL/MariaDB Dump</option>
                  <option value="gzip">SQL مضغوط GZIP</option>
                  <option value="zip">أرشيف ZIP مركب</option>
                </select>
              </label>
              <label className={styles.field}>عدد النسخ المحتفظ بها
                <input type="number" min="1" value={settings.retention_count || 30} onChange={(event) => updateSetting('retention_count', Number(event.target.value))} />
              </label>
              <label className={styles.field}>مدة الاحتفاظ بالأيام
                <input type="number" min="1" value={settings.retention_days || 90} onChange={(event) => updateSetting('retention_days', Number(event.target.value))} />
              </label>
              <label className={styles.checkRow}>
                <input type="checkbox" checked={settings.include_database !== false} onChange={(event) => updateSetting('include_database', event.target.checked)} />
                تضمين قاعدة البيانات
              </label>
              <label className={styles.checkRow}>
                <input type="checkbox" checked={settings.include_files !== false} onChange={(event) => updateSetting('include_files', event.target.checked)} />
                تضمين ملفات الرفع والمرفقات
              </label>
              <label className={styles.checkRow}>
                <input type="checkbox" checked={settings.compression !== false} onChange={(event) => updateSetting('compression', event.target.checked)} />
                ضغط النسخة
              </label>
              <label className={styles.checkRow}>
                <input type="checkbox" checked={settings.encryption !== false} onChange={(event) => updateSetting('encryption', event.target.checked)} />
                تشفير النسخة
              </label>
            </div>
            <div className={styles.actions}>
              <Button type="submit" variant="primary" disabled={loading}>حفظ الإعدادات</Button>
              <Button type="button" variant="success" disabled={loading} onClick={createBackup}>إنشاء نسخة الآن</Button>
            </div>
          </form>
        </Card>
      )}

      <Card title="النسخ الاحتياطية والسجلات">
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>الاسم</th>
                <th>التاريخ</th>
                <th>الحجم</th>
                <th>المصدر</th>
                <th>الحالة</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.backup_id}>
                  <td>{record.name}</td>
                  <td>{formatDate(record.created_at)}</td>
                  <td>{formatSize(record.size_bytes)}</td>
                  <td>{record.source === 'manual' ? 'يدوي' : 'تلقائي'}</td>
                  <td>
                    <span className={`${styles.badge} ${record.status === 'completed' ? styles.completed : record.status === 'running' ? styles.running : styles.failed}`}>
                      {record.status === 'completed' ? 'ناجحة' : record.status === 'running' ? 'قيد التنفيذ' : 'فاشلة'}
                    </span>
                  </td>
                  <td>
                    {record.status === 'completed' && (
                      <div className={styles.actions}>
                        <Button type="button" variant="outline" size="sm" onClick={() => downloadBackup(record)}>تنزيل</Button>
                        <Button type="button" variant="accent" size="sm" onClick={() => restoreBackup(record, 'full')}>استرجاع كامل</Button>
                        {record.format === 'zip' && (
                          <Button type="button" variant="secondary" size="sm" onClick={() => restoreBackup(record, 'selective')}>استرجاع انتقائي</Button>
                        )}
                        <Button type="button" variant="ghostDanger" size="sm" onClick={() => deleteBackup(record)}>حذف</Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {records.length > 0 && (
          <label className={styles.field} style={{ marginTop: '0.75rem' }}>
            الجداول للاسترجاع الانتقائي مفصولة بفواصل
            <input value={selectedTables} placeholder="employees, grades, leaves" onChange={(event) => setSelectedTables(event.target.value)} />
          </label>
        )}
      </Card>
    </div>
  );
}
