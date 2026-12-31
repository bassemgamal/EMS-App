"use client";

import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '@/utils/api';
import { useAuth } from '@/context/AuthContext';
import styles from './page.module.css';

const STATUS_LABELS = {
    draft: 'مسودة',
    pending: 'قيد الانتظار',
    'under-review': 'قيد المراجعة',
    'changes-required': 'طلب تعديل',
    approved: 'موافق عليه',
    rejected: 'مرفوض',
    cancelled: 'ملغى',
    implemented: 'تم التنفيذ',
    'implementation-failed': 'تعذر التنفيذ'
};

const ENTITY_LABELS = {
    employee: 'بيانات موظف',
    archive: 'مستند أرشيف',
    'job-details': 'بيانات الوظيفة',
    appointments: 'التعيينات والتأمينات',
    performance: 'تقييم الأداء',
    rewards: 'المكافآت',
    penalties: 'الجزاءات',
    actions: 'الإجراءات الإدارية',
    'financial-declarations': 'إقرار الذمة المالية',
    qualifications: 'المؤهلات العلمية',
    courses: 'الدورات التدريبية',
    transfers: 'الحالة الوظيفية',
    leaves: 'الإجازات',
    'leave-balance': 'رصيد الإجازات',
    grades: 'الدرجة الوظيفية',
    'grade-history': 'سجل الدرجات'
};

const OPERATION_LABELS = {
    create: 'إضافة',
    update: 'تعديل',
    delete: 'حذف',
    archive: 'اعتماد أرشفة',
    restore: 'استعادة',
    soft_delete: 'حذف أرشيفي'
};

const FIELD_LABELS = {
    full_name: 'الاسم',
    national_id: 'الرقم القومي',
    serial_number: 'الرقم المسلسل',
    file_reference: 'ملف الحفظ',
    address: 'العنوان',
    birth_date: 'تاريخ الميلاد',
    gender: 'النوع',
    religion: 'الديانة',
    phone_number: 'رقم الهاتف',
    marital_status: 'الحالة الاجتماعية',
    employment_status: 'الحالة الوظيفية',
    title: 'الموضوع',
    document_date: 'تاريخ المستند',
    category_code: 'تصنيف المستند',
    issuing_authority: 'جهة الإصدار',
    notes: 'ملاحظات',
    reason: 'سبب الطلب',
    start_date: 'تاريخ البداية',
    end_date: 'تاريخ النهاية',
    leave_type: 'نوع الإجازة',
    duration: 'المدة',
    penalty_number: 'رقم الجزاء'
};

const ACTION_LABELS = {
    create: 'إنشاء الطلب',
    submit: 'إرسال للمراجعة',
    'start-review': 'بدء المراجعة',
    'request-change': 'طلب تعديل',
    approve: 'اعتماد',
    reject: 'رفض',
    cancel: 'إلغاء',
    withdraw: 'سحب',
    execute: 'تنفيذ',
    'execute-failed': 'تعذر التنفيذ'
};

const IGNORED_FIELDS = new Set([
    'created_at', 'updated_at', 'employee_id', 'reason', 'idempotencyKey'
]);

function formatValue(value) {
    if (value === null || value === undefined || value === '') return 'غير مسجل';
    if (typeof value === 'boolean') return value ? 'نعم' : 'لا';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
}

function formatDate(value) {
    if (!value) return 'غير محدد';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

export default function ChangeRequestsPage() {
    const { user, hasRole } = useAuth();
    const [requests, setRequests] = useState([]);
    const [notifications, setNotifications] = useState([]);
    const [selected, setSelected] = useState(null);
    const [filter, setFilter] = useState('all');
    const [comment, setComment] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const notificationsRef = useRef(null);
    const canReview = hasRole([
        'MANAGER', 'ADMIN', 'EMPLOYEE_REVIEWER',
        'ARCHIVE_REVIEWER', 'APPROVER'
    ]);
    const canApprove = hasRole(['MANAGER', 'ADMIN', 'APPROVER']);
    const isSelfSubmission = selected?.submitter_id === user?.id;

    const load = async () => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams();
            if (filter !== 'all') params.set('status', filter);
            const [requestsResponse, notificationsResponse] = await Promise.all([
                apiFetch(`/api/change-requests?${params.toString()}`),
                apiFetch('/api/change-requests/notifications')
            ]);
            if (!requestsResponse.ok) throw new Error('تعذر تحميل الطلبات');
            if (!notificationsResponse.ok) throw new Error('تعذر تحميل التنبيهات');
            setRequests(await requestsResponse.json());
            setNotifications(await notificationsResponse.json());
        } catch (loadError) {
            setError(loadError.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, [filter]);

    const openRequest = async (requestId) => {
        const response = await apiFetch(`/api/change-requests/${requestId}`);
        if (!response.ok) return;
        setSelected(await response.json());
        setComment('');
    };

    const act = async (action) => {
        if (!selected) return;
        setError('');
        const response = await apiFetch(`/api/change-requests/${selected.request_id}/${action}`, {
            method: 'POST',
            body: JSON.stringify({ comment })
        });
        if (!response.ok) {
            const data = await response.json().catch(() => ({}));
            setError(data.message || 'تعذر تنفيذ الإجراء');
            return;
        }
        setSelected(await response.json());
        await load();
    };

    const markRead = async (notificationId) => {
        await apiFetch(`/api/change-requests/notifications/${notificationId}/read`, {
            method: 'PUT'
        });
        await load();
    };

    const scrollToNotifications = () => {
        notificationsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const unreadCount = notifications.filter((item) => !item.is_read).length;
    const oldValues = selected?.old_values || {};
    const newValues = selected?.new_values || {};
    const keys = [...new Set([
        ...Object.keys(oldValues),
        ...Object.keys(newValues)
    ])].filter((key) => !IGNORED_FIELDS.has(key));
    const changedFields = keys.filter((key) => selected?.operation === 'create'
        || formatValue(oldValues[key]) !== formatValue(newValues[key]));

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <div className={styles.titleBlock}>
                    <span className={styles.titleIcon}>✅</span>
                    <div>
                        <h1>المراجعة والموافقات</h1>
                        <p>متابعة الطلبات وأحكام التنفيذ والملاحظات</p>
                    </div>
                </div>
                <button type="button" className={styles.notificationBadge} onClick={scrollToNotifications}>
                    <span className={styles.notificationIcon}>🔔</span>
                    <span>تنبيهات غير مقروءة</span>
                    <strong>{unreadCount}</strong>
                </button>
            </div>

            {error && <div className={styles.error}>{error}</div>}

            <div className={styles.layout}>
                <aside className={styles.sidebarPanel}>
                    <div className={styles.filterRow}>
                        <label htmlFor="status-filter">عرض الطلبات</label>
                        <select
                            id="status-filter"
                            value={filter}
                            onChange={(event) => setFilter(event.target.value)}
                        >
                            <option value="all">جميع الحالات</option>
                            {Object.entries(STATUS_LABELS).map(([value, label]) => (
                                <option key={value} value={value}>{label}</option>
                            ))}
                        </select>
                    </div>

                    {loading ? (
                        <div className={styles.emptyState}>جار تحميل الطلبات...</div>
                    ) : (
                        <div className={styles.requestList}>
                            {requests.map((request) => (
                                <button
                                    type="button"
                                    key={request.request_id}
                                    className={`${styles.requestCard} ${selected?.request_id === request.request_id ? styles.activeCard : ''}`}
                                    onClick={() => openRequest(request.request_id)}
                                >
                                    <div className={styles.cardTop}>
                                        <strong>{ENTITY_LABELS[request.entity_type] || request.entity_type}</strong>
                                        <span className={styles.requestNumber}>طلب #{request.request_id}</span>
                                    </div>
                                    <div className={styles.cardMiddle}>
                                        <span>{OPERATION_LABELS[request.operation] || request.operation}</span>
                                        <span className={styles.status} data-status={request.status}>
                                            {STATUS_LABELS[request.status] || request.status}
                                        </span>
                                    </div>
                                    <span className={styles.requestMeta}>
                                        {request.employee_name ? `الموظف: ${request.employee_name}` : 'لا يرتبط بموظف محدد'}
                                    </span>
                                    <span className={styles.requestDate}>{formatDate(request.created_at)}</span>
                                </button>
                            ))}
                            {!requests.length && <div className={styles.emptyState}>لا توجد طلبات مطابقة للعرض.</div>}
                        </div>
                    )}
                </aside>

                <main className={styles.detailPanel}>
                    {selected ? (
                        <>
                            <div className={styles.detailHeader}>
                                <div>
                                    <span className={styles.detailEyebrow}>تفاصيل الطلب</span>
                                    <h2>طلب رقم #{selected.request_id}</h2>
                                    <p>{ENTITY_LABELS[selected.entity_type] || selected.entity_type} — {OPERATION_LABELS[selected.operation] || selected.operation}</p>
                                </div>
                                <span className={styles.status} data-status={selected.status}>
                                    {STATUS_LABELS[selected.status] || selected.status}
                                </span>
                            </div>

                            <div className={styles.metadataGrid}>
                                <div className={styles.metadataItem}>
                                    <span>المقدم</span>
                                    <strong>{selected.submitter_name || 'غير مسجل'}</strong>
                                </div>
                                <div className={styles.metadataItem}>
                                    <span>الموظف المرتبط</span>
                                    <strong>{selected.employee_name || 'غير مرتبط بموظف'}</strong>
                                </div>
                                <div className={styles.metadataItem}>
                                    <span>المراجع</span>
                                    <strong>{selected.reviewer_name || 'لم تبدأ المراجعة'}</strong>
                                </div>
                                <div className={styles.metadataItem}>
                                    <span>المعتمد النهائي</span>
                                    <strong>{selected.approver_name || 'بانتظار الاعتماد'}</strong>
                                </div>
                                <div className={styles.metadataItem}>
                                    <span>تاريخ الإنشاء</span>
                                    <strong>{formatDate(selected.created_at)}</strong>
                                </div>
                                <div className={styles.metadataItem}>
                                    <span>آخر تحديث</span>
                                    <strong>{formatDate(selected.updated_at)}</strong>
                                </div>
                            </div>

                            {selected.reason && (
                                <div className={styles.reasonBox}>
                                    <span>مبرر الطلب</span>
                                    <p>{selected.reason}</p>
                                </div>
                            )}

                            <div className={styles.changesSection}>
                                <div className={styles.sectionTitle}>
                                    <h3>البيانات المطلوب تغييرها</h3>
                                    <span>{changedFields.length} حقل</span>
                                </div>
                                {changedFields.length ? (
                                    <div className={styles.changesTable}>
                                        {changedFields.map((key) => (
                                            <div className={styles.changeRow} key={key}>
                                                <strong>{FIELD_LABELS[key] || key}</strong>
                                                <div className={styles.oldValue}>
                                                    <span>القيمة السابقة</span>
                                                    <p>{formatValue(oldValues[key])}</p>
                                                </div>
                                                <div className={styles.newValue}>
                                                    <span>القيمة المطلوبة</span>
                                                    <p>{formatValue(newValues[key])}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className={styles.emptyState}>لا توجد حقول تفاصيل مسجلة لهذا الطلب.</div>
                                )}
                            </div>

                            {canReview && ['pending', 'under-review', 'changes-required', 'implementation-failed'].includes(selected.status) && (
                                <div className={styles.actions}>
                                    <div className={styles.commentField}>
                                        <label htmlFor="review-comment">تعليق المراجعة</label>
                                        <textarea
                                            id="review-comment"
                                            value={comment}
                                            onChange={(event) => setComment(event.target.value)}
                                            placeholder="اكتب سبب الرفض أو التعديل أو الاعتماد..."
                                        />
                                    </div>
                                    <div className={styles.actionButtons}>
                                        {selected.status === 'pending' && (
                                            <button type="button" className={styles.secondary} onClick={() => act('start-review')}>
                                                بدء المراجعة
                                            </button>
                                        )}
                                        {selected.status !== 'implementation-failed' && (
                                            <button type="button" className={styles.secondary} onClick={() => act('request-change')}>
                                                طلب تعديل
                                            </button>
                                        )}
                                        {canApprove && !isSelfSubmission && (
                                            <button type="button" className={styles.approve} onClick={() => act('approve')}>
                                                اعتماد وتنفيذ
                                            </button>
                                        )}
                                        {selected.status !== 'implementation-failed' && (
                                            <button type="button" className={styles.reject} onClick={() => act('reject')}>
                                                رفض الطلب
                                            </button>
                                        )}
                                    </div>
                                </div>
                            )}

                            {selected.status === 'pending' && selected.submitter_id === user?.id && (
                                <div className={styles.actions}>
                                    <button type="button" className={styles.reject} onClick={() => act('withdraw')}>
                                        سحب الطلب
                                    </button>
                                </div>
                            )}

                            <div className={styles.timeline}>
                                <div className={styles.sectionTitle}>
                                    <h3>مسار المراجعة</h3>
                                    <span>{(selected.actions || []).length} إجراء</span>
                                </div>
                                {(selected.actions || []).map((action) => (
                                    <div key={action.action_id} className={styles.timelineItem}>
                                        <div className={styles.timelineMarker}>•</div>
                                        <div className={styles.timelineContent}>
                                            <strong>{ACTION_LABELS[action.action] || action.action}</strong>
                                            <span>{action.actor_name || 'مستخدم النظام'}{action.comment ? ` — ${action.comment}` : ''}</span>
                                        </div>
                                        <time>{formatDate(action.created_at)}</time>
                                    </div>
                                ))}
                                {!selected.actions?.length && (
                                    <div className={styles.emptyState}>لا يوجد سجل إجراءات حتى الآن.</div>
                                )}
                            </div>
                        </>
                    ) : (
                        <div className={styles.emptyDetail}>
                            <span>📋</span>
                            <h2>اختر طلبًا لعرض التفاصيل</h2>
                            <p>سيتم عرض بيانات المقدم والمراجع والاعتماد والحقول المتغيرة هنا.</p>
                        </div>
                    )}
                </main>
            </div>

            <section className={styles.notifications} ref={notificationsRef}>
                <div className={styles.sectionTitle}>
                    <h2>الإشعارات</h2>
                    <span>{notifications.length} إشعار</span>
                </div>
                {notifications.map((notification) => (
                    <button
                        type="button"
                        key={notification.notification_id}
                        className={`${styles.notification} ${notification.is_read ? '' : styles.unread}`}
                        onClick={() => markRead(notification.notification_id)}
                    >
                        <span className={styles.notificationDot}>{notification.is_read ? '✓' : '●'}</span>
                        <div>
                            <strong>{notification.title}</strong>
                            <p>{notification.message}</p>
                        </div>
                        <time>{formatDate(notification.created_at)}</time>
                    </button>
                ))}
                {!notifications.length && <div className={styles.emptyState}>لا توجد إشعارات.</div>}
            </section>
        </div>
    );
}
