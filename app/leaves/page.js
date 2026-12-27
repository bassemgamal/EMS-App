"use client";
import { useState, useEffect, useCallback, useRef } from 'react';
import { useEmployee } from '@/context/EmployeeContext';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/utils/api';
import { printArchiveDocument } from '@/utils/printArchiveDocument';
import EmployeeHeader from '@/components/EmployeeHeader';
import Card from '@/components/Card';
import FormField from '@/components/FormField';
import Button from '@/components/Button';
import ArchivePanel from '@/components/ArchivePanel';
import styles from './page.module.css';

const API = 'http://localhost:5001';
const ARCHIVE_STATUS_LABELS = {
    draft: 'مسودة',
    'pending-review': 'قيد المراجعة',
    rejected: 'مرفوضة',
    approved: 'معتمدة',
    archived: 'مؤرشفة',
    deleted: 'محذوفة'
};
const ARCHIVE_STATUS_COLORS = {
    draft: '#92400e',
    'pending-review': '#1d4ed8',
    rejected: '#b91c1c',
    approved: '#166534',
    archived: '#3730a3',
    deleted: '#475569'
};
const getLeaveArchiveCategoryCode = (leaveType) => (
    leaveType === 'غياب عن العمل' ? 'absence' : 'leave'
);

const toPolicyForm = (policy) => ({
    balance_year_start: formatDateInput(policy?.balance_year_start),
    balance_year_end: formatDateInput(policy?.balance_year_end),
    tier_less_than_1_regular: policy?.tier_less_than_1_regular ?? '',
    tier_less_than_1_emergency: policy?.tier_less_than_1_emergency ?? '',
    tier_1_to_9_regular: policy?.tier_1_to_9_regular ?? '',
    tier_1_to_9_emergency: policy?.tier_1_to_9_emergency ?? '',
    tier_10_plus_regular: policy?.tier_10_plus_regular ?? '',
    tier_10_plus_emergency: policy?.tier_10_plus_emergency ?? '',
    tier_age_50_plus_regular: policy?.tier_age_50_plus_regular ?? '',
    tier_age_50_plus_emergency: policy?.tier_age_50_plus_emergency ?? ''
});

const toBalanceForm = (balance) => ({
    regular_annual: balance?.regular_annual ?? '',
    emergency_annual: balance?.emergency_annual ?? '',
    regular_balance: balance?.regular_balance ?? '',
    emergency_balance: balance?.emergency_balance ?? '',
    balance_year_start: formatDateInput(balance?.balance_year_start),
    balance_year_end: formatDateInput(balance?.balance_year_end)
});

const yearsBetween = (fromDate) => {
    if (!fromDate) return null;
    const from = new Date(fromDate);
    if (Number.isNaN(from.getTime())) return null;
    const to = new Date();
    let years = to.getFullYear() - from.getFullYear();
    const m = to.getMonth() - from.getMonth();
    if (m < 0 || (m === 0 && to.getDate() < from.getDate())) years--;
    return years;
};

const computeTier = (age, serviceYears, policy) => {
    const base = { age, serviceYears, tier: 'غير محدد', regular: null, emergency: null, precedence: false };
    if (age !== null && age >= 50) {
        return {
            ...base,
            tier: 'أكثر من 50 سنة',
            regular: policy && policy.tier_age_50_plus_regular != null ? policy.tier_age_50_plus_regular : 45,
            emergency: policy && policy.tier_age_50_plus_emergency != null ? policy.tier_age_50_plus_emergency : 7,
            precedence: true
        };
    }
    if (serviceYears !== null) {
        if (serviceYears < 1) {
            return {
                ...base,
                tier: 'أقل من سنة',
                regular: policy && policy.tier_less_than_1_regular != null ? policy.tier_less_than_1_regular : 0,
                emergency: policy && policy.tier_less_than_1_emergency != null ? policy.tier_less_than_1_emergency : 0,
                precedence: false
            };
        }
        if (serviceYears < 10) {
            return {
                ...base,
                tier: 'من سنة إلى 9 سنوات',
                regular: policy && policy.tier_1_to_9_regular != null ? policy.tier_1_to_9_regular : 0,
                emergency: policy && policy.tier_1_to_9_emergency != null ? policy.tier_1_to_9_emergency : 0,
                precedence: false
            };
        }
        return {
            ...base,
            tier: '10 سنوات فأكثر',
            regular: policy && policy.tier_10_plus_regular != null ? policy.tier_10_plus_regular : 0,
            emergency: policy && policy.tier_10_plus_emergency != null ? policy.tier_10_plus_emergency : 0,
            precedence: false
        };
    }
    return base;
};

const sumLeaveDuration = (leaves, leaveType, yearStart, yearEnd) => leaves.reduce((total, leave) => {
    if (leave.leave_type !== leaveType) return total;
    const leaveStart = formatDateInput(leave.start_date);
    if (!leaveStart || (yearStart && leaveStart < yearStart) || (yearEnd && leaveStart > yearEnd)) return total;
    const duration = Number(leave.duration);
    return Number.isInteger(duration) && duration > 0 ? total + duration : total;
}, 0);

const calculateDuration = (start, end) => {
    if (!start || !end) return 0;
    const s = new Date(start);
    const e = new Date(end);
    const diffDays = Math.ceil((e - s) / (1000 * 60 * 60 * 24)) + 1;
    return diffDays > 0 ? diffDays : 0;
};

const formatDateInput = (date) => {
    if (!date) return '';
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const getLeaveStatus = (start, end) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const s = new Date(start);
    const e = new Date(end);
    if (s > today) return { text: 'مؤجلة', class: 'deferred' };
    if (today >= s && today <= e) return { text: 'سارية', class: 'active' };
    if (today > e) return { text: 'منتهية', class: 'ended' };
    return { text: 'غير محدد', class: 'unknown' };
};

const getRemainingDays = (end) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const e = new Date(end);
    const diffDays = Math.ceil((e - today) / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
};

const resolvePenaltyNumber = (leaveType, penaltyNumber, penaltyCustom) => {
    if (leaveType !== 'غياب عن العمل') return '';
    if (penaltyNumber === 'رقم') return penaltyCustom || '';
    return penaltyNumber || '';
};

export default function LeavesPage() {
    const { activeEmployee, leaveSummary, leaveSummaryError, refreshLeaveSummary } = useEmployee();
    const { user, hasRole } = useAuth();
    const canEdit = hasRole(['ADMIN', 'MANAGER']);
    const canDelete = hasRole(['ADMIN']);
    const canArchive = hasRole(['ARCHIVER', 'MANAGER', 'ADMIN']);

    const [records, setRecords] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [archiveDocuments, setArchiveDocuments] = useState([]);
    const [archiveStatusLoading, setArchiveStatusLoading] = useState(false);
    const [archiveStatusError, setArchiveStatusError] = useState(null);
    const [archiveModal, setArchiveModal] = useState(null);
    const [deletingLeaveId, setDeletingLeaveId] = useState(null);
    const [editPenaltyId, setEditPenaltyId] = useState(null);
    const [editPenaltyData, setEditPenaltyData] = useState({ penalty_number: '', penalty_custom: '' });
    const editLeavePanelRef = useRef(null);
    const [leaveTypes, setLeaveTypes] = useState([]);
    const [newData, setNewData] = useState({ leave_type: '', start_date: '', end_date: '', duration: '', notes: '', penalty_number: '', penalty_custom: '' });
    const [policy, setPolicy] = useState(null);
    const [policyData, setPolicyData] = useState({
        balance_year_start: '', balance_year_end: '',
        tier_less_than_1_regular: '', tier_less_than_1_emergency: '',
        tier_1_to_9_regular: '', tier_1_to_9_emergency: '',
        tier_10_plus_regular: '', tier_10_plus_emergency: '',
        tier_age_50_plus_regular: '', tier_age_50_plus_emergency: ''
    });
    const [balance, setBalance] = useState(null);
    const [balanceData, setBalanceData] = useState({
        regular_annual: '', emergency_annual: '', regular_balance: '', emergency_balance: '',
        balance_year_start: '', balance_year_end: ''
    });
    const [tierInfo, setTierInfo] = useState(null);
    const [policySaving, setPolicySaving] = useState(false);
    const [balanceSaving, setBalanceSaving] = useState(false);
    const [settingsVisible, setSettingsVisible] = useState(false);
    const [policyEditMode, setPolicyEditMode] = useState(false);
    const [balanceEditMode, setBalanceEditMode] = useState(false);
    const [settingsError, setSettingsError] = useState('');

    useEffect(() => {
        if (editPenaltyId !== null) {
            editLeavePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [editPenaltyId]);

    const regularBalance = leaveSummary?.regularBalance ?? 0;
    const emergencyBalance = leaveSummary?.emergencyBalance ?? 0;
    const hajjUsed = !!leaveSummary?.hajjUsed;

    useEffect(() => {
        apiFetch(`${API}/api/reference-data/values?category=leave_type`)
            .then(res => res.json())
            .then(data => {
                const arr = Array.isArray(data) ? data : (data.values || []);
                setLeaveTypes(arr.map(v => v.value || v));
            })
            .catch(() => setLeaveTypes(['دوري', 'طارئة', 'مرضي', 'رعاية طفل', 'وضع', 'بدون مرتب', 'اداء مناسك حج', 'اداء مناسك عمره']));
    }, []);

    const fetchRecords = async () => {
        if (!activeEmployee) return;
        setLoading(true);
        try {
            const res = await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/leaves`);
            if (!res.ok) throw new Error('تعذر تحميل سجلات الإجازات');
            const data = await res.json();
            setRecords(Array.isArray(data) ? data : []);
        } catch (error) { console.error(error); } finally { setLoading(false); }
    };

    const loadArchiveDocuments = useCallback(async () => {
        const employeeId = activeEmployee?.employee_id;
        if (!employeeId || !canArchive) {
            setArchiveDocuments([]);
            setArchiveStatusLoading(false);
            setArchiveStatusError(null);
            return;
        }

        setArchiveStatusLoading(true);
        setArchiveStatusError(null);
        try {
            const responses = await Promise.all(['leave', 'absence'].map((categoryCode) => (
                apiFetch(`${API}/api/archive/${employeeId}/documents?category_code=${categoryCode}`)
            )));
            const documents = [];
            for (const response of responses) {
                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    throw new Error(errorData.message || 'فشل تحميل مستندات الأرشيف');
                }
                const data = await response.json();
                if (!Array.isArray(data) && !Array.isArray(data?.documents)) {
                    throw new Error('استجابة مستندات الأرشيف غير صالحة');
                }
                documents.push(...(Array.isArray(data) ? data : data.documents));
            }
            setArchiveDocuments(documents.filter((document) => document.source_module === 'leaves'));
        } catch (error) {
            console.error('Failed to load leave archive documents:', error);
            setArchiveStatusError('تعذر تحميل حالة الأرشفة');
        } finally {
            setArchiveStatusLoading(false);
        }
    }, [activeEmployee?.employee_id, canArchive]);

    useEffect(() => {
        if (activeEmployee) fetchRecords();
    }, [activeEmployee]);

    useEffect(() => {
        loadArchiveDocuments();
    }, [loadArchiveDocuments]);

    const getArchiveDocument = (record) => {
        const categoryCode = getLeaveArchiveCategoryCode(record.leave_type);
        return archiveDocuments.find((document) => (
            document.source_module === 'leaves'
            && String(document.source_record_id) === String(record.leave_id)
            && document.category_code === categoryCode
        ));
    };

    const canModifyArchiveDocument = (document) => (
        ['draft', 'pending-review', 'rejected'].includes(document.status)
        && (hasRole(['MANAGER', 'ADMIN']) || String(document.created_by) === String(user?.id ?? user?.employee_id))
    );

    useEffect(() => {
        if (!activeEmployee) return;
        setSettingsError('');
        setPolicyEditMode(false);
        setBalanceEditMode(false);
        setBalance(null);
        setBalanceData(toBalanceForm(null));
        const load = async () => {
            try {
                const pRes = await apiFetch(`${API}/api/leave-policy`);
                if (!pRes.ok) throw new Error('تعذر تحميل السياسة العامة للإجازات');
                const p = await pRes.json();
                setPolicy(p);
                setPolicyData(toPolicyForm(p));
                setPolicyEditMode(!p);

                const bRes = await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/leave-balance`);
                if (!bRes.ok) throw new Error('تعذر تحميل رصيد إجازات الموظف');
                const b = await bRes.json();
                setBalance(b);
                setBalanceData(toBalanceForm(b));
                const hasSavedBalance = b && [
                    'regular_annual',
                    'emergency_annual',
                    'regular_balance',
                    'emergency_balance',
                    'balance_year_start',
                    'balance_year_end'
                ].every(field => b[field] !== null && b[field] !== undefined);

                const employeeRes = await apiFetch(`${API}/api/employees/${activeEmployee.employee_id}`);
                if (!employeeRes.ok) throw new Error('تعذر تحميل بيانات الموظف');
                const employee = await employeeRes.json();

                const aRes = await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/appointments`);
                if (!aRes.ok) throw new Error('تعذر تحميل بيانات التعيين');
                const a = await aRes.json();

                const workStart = a?.work_start_date;
                const age = yearsBetween(employee?.birth_date ?? activeEmployee.birth_date);
                const serviceYears = yearsBetween(workStart);
                const employeeTier = computeTier(age, serviceYears, p);
                setTierInfo(employeeTier);

                let balanceInitializationError = '';
                if (!hasSavedBalance) {
                    const policyForm = toPolicyForm(p);
                    if (!p || !policyForm.balance_year_start || !policyForm.balance_year_end) {
                        balanceInitializationError = 'تعذر إنشاء رصيد الإجازات تلقائيًا لعدم اكتمال السياسة العامة.';
                    } else if (employeeTier.regular == null || employeeTier.emergency == null) {
                        balanceInitializationError = 'تعذر إنشاء رصيد الإجازات تلقائيًا لعدم تحديد شريحة الموظف.';
                    } else {
                        const leavesRes = await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/leaves`);
                        if (!leavesRes.ok) throw new Error('تعذر تحميل الإجازات السابقة لإنشاء رصيد الموظف.');
                        const employeeLeaves = await leavesRes.json();
                        if (!Array.isArray(employeeLeaves)) throw new Error('بيانات الإجازات السابقة غير صالحة.');

                        const initialBalance = {
                            regular_annual: employeeTier.regular,
                            emergency_annual: employeeTier.emergency,
                            regular_balance: Math.max(0, Number(employeeTier.regular) - sumLeaveDuration(
                                employeeLeaves,
                                'دوري',
                                policyForm.balance_year_start,
                                policyForm.balance_year_end
                            )),
                            emergency_balance: Math.max(0, Number(employeeTier.emergency) - sumLeaveDuration(
                                employeeLeaves,
                                'طارئة',
                                policyForm.balance_year_start,
                                policyForm.balance_year_end
                            )),
                            balance_year_start: policyForm.balance_year_start,
                            balance_year_end: policyForm.balance_year_end
                        };

                        setBalanceSaving(true);
                        try {
                            const saveRes = await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/leave-balance`, {
                                method: 'PUT',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify(initialBalance)
                            });
                            if (!saveRes.ok) throw new Error('تعذر إنشاء رصيد الإجازات للموظف الجديد.');
                            const savedRes = await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/leave-balance`);
                            if (!savedRes.ok) throw new Error('تم إنشاء الرصيد ولكن تعذر إعادة تحميله.');
                            const savedBalance = await savedRes.json();
                            if (!savedBalance) throw new Error('لم يتم العثور على رصيد الإجازات بعد إنشائه.');
                            setBalance(savedBalance);
                            setBalanceData(toBalanceForm(savedBalance));
                            await refreshLeaveSummary();
                        } finally {
                            setBalanceSaving(false);
                        }
                    }
                }
                setSettingsError(balanceInitializationError);
            } catch (error) {
                console.error(error);
                setSettingsError(error.message || 'تعذر تحميل إعدادات الإجازات من قاعدة البيانات.');
            }
        };
        load();
    }, [activeEmployee]);

    const hasOverlap = (start, end) => {
        const ns = new Date(start);
        const ne = new Date(end);
        return records.some(r => {
            const rs = new Date(r.start_date);
            const re = new Date(r.end_date);
            return rs <= ne && re >= ns;
        });
    };

    const handleDateChange = (field, value) => {
        const updated = { ...newData, [field]: value };
        if (field === 'start_date' || field === 'end_date') {
            updated.duration = calculateDuration(updated.start_date, updated.end_date);
        }
        setNewData(updated);
    };

    const handleAdd = async (e) => {
        e.preventDefault();
        if (!canEdit) return;
        if (!newData.leave_type) { alert('برجاء اختيار النوع'); return; }
        if (!newData.start_date || !newData.end_date) { alert('برجاء تحديد تاريخي البداية والنهاية'); return; }
        if (new Date(newData.end_date) < new Date(newData.start_date)) { alert('تاريخ الانتهاء يجب أن يكون بعد أو مساوٍ لتاريخ البدء'); return; }
        const duration = Number(newData.duration || 0);
        if (!Number.isInteger(duration) || duration <= 0) { alert('المدة غير صالحة'); return; }
        if (hasOverlap(newData.start_date, newData.end_date)) { alert('ممنوع اضافة اجازة على اجازة سارية أو مؤجلة'); return; }
        if (newData.leave_type === 'دوري' && duration > regularBalance) { alert('رصيد الإجازات الدوري غير كافٍ'); return; }
        if (newData.leave_type === 'طارئة' && duration > emergencyBalance) { alert('رصيد الإجازات الطارئة غير كافٍ'); return; }
        if (newData.leave_type === 'اداء مناسك حج' && hajjUsed) { alert('تم أداء مناسك الحج سابقاً للموظف، لا يمكن إضافة إجازة حج مرة أخرى'); return; }
        if (newData.leave_type === 'غياب عن العمل') {
            const penalty = resolvePenaltyNumber(newData.leave_type, newData.penalty_number, newData.penalty_custom);
            if (penalty && penalty !== 'لم يتم توقيع الجزاء بعد' && penalty !== 'حفظ') {
                const exists = records.some(r => resolvePenaltyNumber(r.leave_type, r.penalty_number, r.penalty_custom) === penalty);
                if (exists) { alert('رقم الجزاء مسجل سابقاً لطلب إجازة آخر'); return; }
            }
        }

        setSaving(true);
        try {
            const response = await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/leaves`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    leave_type: newData.leave_type,
                    start_date: newData.start_date,
                    end_date: newData.end_date,
                    duration,
                    notes: newData.notes,
                    penalty_number: resolvePenaltyNumber(newData.leave_type, newData.penalty_number, newData.penalty_custom)
                })
            });
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.message || 'تعذر تسجيل إجازة/ غياب');
            }
            setNewData({ leave_type: '', start_date: '', end_date: '', duration: '', notes: '', penalty_number: '', penalty_custom: '' });
            await refreshLeaveSummary();
            fetchRecords();
        } catch (error) {
            console.error(error);
            alert(error.message || 'تعذر تسجيل إجازة/ غياب');
        } finally { setSaving(false); }
    };

    const handleDelete = async (id) => {
        if (!canDelete) return;
        if (!confirm('سيتم حذف سجل الإجازة وملفات أرشيفه المرتبطة نهائيًا، مع استعادة الرصيد إن كان مستحقًا. هل تريد المتابعة؟')) return;
        setDeletingLeaveId(id);
        try {
            const response = await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/leaves/${id}`, { method: 'DELETE' });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                alert(result.message || 'فشل حذف سجل الإجازة');
                return;
            }
            alert(result.cleanupPending
                ? 'تم حذف السجل والأرشيف واستعادة الرصيد، لكن تعذر تنظيف بعض الملفات؛ يرجى مراجعة مسؤول النظام.'
                : 'تم حذف سجل الإجازة وملفات الأرشيف المرتبطة به.');
            await refreshLeaveSummary();
            await Promise.all([fetchRecords(), loadArchiveDocuments()]);
        } catch (error) {
            console.error(error);
            alert(`فشل حذف سجل الإجازة: ${error.message}`);
        } finally {
            setDeletingLeaveId(null);
        }
    };

    const handleEditPenalty = async (id) => {
        if (!canEdit) return;
        const record = records.find(r => r.leave_id === id);
        if (!record) return;
        setEditPenaltyId(id);
        const storedPenalty = record.penalty_number || '';
        let displayPenaltyNumber = storedPenalty;
        let penaltyCustom = '';
        if (storedPenalty && storedPenalty !== 'لم يتم توقيع الجزاء بعد' && storedPenalty !== 'حفظ' && storedPenalty !== 'رقم') {
            displayPenaltyNumber = 'رقم';
            penaltyCustom = storedPenalty;
        }
        setEditPenaltyData({
            leave_type: record.leave_type || '',
            start_date: formatDateInput(record.start_date),
            end_date: formatDateInput(record.end_date),
            duration: record.duration || '',
            notes: record.notes || '',
            penalty_number: displayPenaltyNumber,
            penalty_custom: penaltyCustom
        });
    };

    const handleSavePenalty = async (id) => {
        if (!canEdit) return;
        if (!editPenaltyData.leave_type) { alert('برجاء اختيار نوع إجازة/ غياب'); return; }
        if (!editPenaltyData.start_date || !editPenaltyData.end_date) { alert('برجاء تحديد تاريخي البداية والنهاية'); return; }
        if (new Date(editPenaltyData.end_date) < new Date(editPenaltyData.start_date)) { alert('تاريخ الانتهاء يجب أن يكون بعد أو مساوٍ لتاريخ البدء'); return; }
        const duration = Number(editPenaltyData.duration || 0);
        if (!Number.isInteger(duration) || duration <= 0) { alert('المدة غير صالحة'); return; }
        if (editPenaltyData.leave_type === 'غياب عن العمل') {
            const penalty = resolvePenaltyNumber(editPenaltyData.leave_type, editPenaltyData.penalty_number, editPenaltyData.penalty_custom);
            if (penalty && penalty !== 'لم يتم توقيع الجزاء بعد' && penalty !== 'حفظ') {
                const exists = records.some(r => r.leave_id !== editPenaltyId && resolvePenaltyNumber(r.leave_type, r.penalty_number, r.penalty_custom) === penalty);
                if (exists) { alert('رقم الجزاء مسجل سابقاً لطلب إجازة آخر'); return; }
            }
        }
        setSaving(true);
        try {
            const response = await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/leaves/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    leave_type: editPenaltyData.leave_type,
                    start_date: editPenaltyData.start_date,
                    end_date: editPenaltyData.end_date,
                    duration,
                    notes: editPenaltyData.notes,
                    penalty_number: resolvePenaltyNumber(editPenaltyData.leave_type, editPenaltyData.penalty_number, editPenaltyData.penalty_custom)
                })
            });
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.message || 'تعذر تحديث السجل');
            }
            setEditPenaltyId(null);
            await refreshLeaveSummary();
            fetchRecords();
        } catch (error) {
            console.error(error);
            alert(error.message || 'تعذر تحديث السجل');
        } finally { setSaving(false); }
    };

    const handleSavePolicy = async (e) => {
        e.preventDefault();
        if (!canEdit) return;
        setPolicySaving(true);
        try {
            const leavesRes = await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/leaves`);
            if (!leavesRes.ok) throw new Error('تعذر تحميل سجلات الإجازات لاحتساب الرصيد الجديد');
            const employeeLeaves = await leavesRes.json();
            if (!Array.isArray(employeeLeaves)) throw new Error('تعذر قراءة سجلات الإجازات لاحتساب الرصيد الجديد');

            const saveRes = await apiFetch(`${API}/api/leave-policy`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(policyData)
            });
            if (!saveRes.ok) throw new Error('تعذر حفظ السياسة العامة للإجازات');
            const loadRes = await apiFetch(`${API}/api/leave-policy`);
            if (!loadRes.ok) throw new Error('تم الحفظ ولكن تعذر إعادة تحميل السياسة العامة');
            const savedPolicy = await loadRes.json();
            if (!savedPolicy) throw new Error('لم يتم العثور على السياسة المحفوظة في قاعدة البيانات');
            const savedForm = toPolicyForm(savedPolicy);
            setPolicy(savedPolicy);
            setPolicyData(savedForm);
            if (tierInfo) {
                const updatedTierInfo = computeTier(tierInfo.age, tierInfo.serviceYears, savedPolicy);
                const regularUsed = sumLeaveDuration(
                    employeeLeaves,
                    'دوري',
                    savedForm.balance_year_start,
                    savedForm.balance_year_end
                );
                const emergencyUsed = sumLeaveDuration(
                    employeeLeaves,
                    'طارئة',
                    savedForm.balance_year_start,
                    savedForm.balance_year_end
                );
                setTierInfo(updatedTierInfo);
                setBalanceData(prev => ({
                    ...prev,
                    regular_annual: updatedTierInfo.regular != null ? String(updatedTierInfo.regular) : prev.regular_annual,
                    emergency_annual: updatedTierInfo.emergency != null ? String(updatedTierInfo.emergency) : prev.emergency_annual,
                    regular_balance: updatedTierInfo.regular != null
                        ? String(Math.max(0, Number(updatedTierInfo.regular) - regularUsed))
                        : prev.regular_balance,
                    emergency_balance: updatedTierInfo.emergency != null
                        ? String(Math.max(0, Number(updatedTierInfo.emergency) - emergencyUsed))
                        : prev.emergency_balance,
                    balance_year_start: savedForm.balance_year_start || prev.balance_year_start,
                    balance_year_end: savedForm.balance_year_end || prev.balance_year_end
                }));
            }
            setPolicyEditMode(false);
            setSettingsError('');
        } catch (error) {
            console.error(error);
            setSettingsError(error.message || 'تعذر حفظ أو تحميل السياسة العامة للإجازات.');
        } finally { setPolicySaving(false); }
    };

    const handleEnablePolicyEdit = () => {
        setSettingsError('');
        setPolicyEditMode(true);
    };

    const handleSaveBalance = async (e) => {
        e.preventDefault();
        if (!canEdit) return;
        setBalanceSaving(true);
        try {
            const saveRes = await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/leave-balance`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(balanceData)
            });
            if (!saveRes.ok) throw new Error('تعذر حفظ رصيد إجازات الموظف');
            const loadRes = await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/leave-balance`);
            if (!loadRes.ok) throw new Error('تم الحفظ ولكن تعذر إعادة تحميل رصيد الموظف');
            const savedBalance = await loadRes.json();
            if (!savedBalance) throw new Error('لم يتم العثور على الرصيد المحفوظ في قاعدة البيانات');
            setBalance(savedBalance);
            setBalanceData(toBalanceForm(savedBalance));
            await refreshLeaveSummary();
            setBalanceEditMode(false);
            setSettingsError('');
        } catch (error) {
            console.error(error);
            setSettingsError(error.message || 'تعذر حفظ أو تحميل رصيد الإجازات.');
        } finally { setBalanceSaving(false); }
    };

    const handleEnableBalanceEdit = () => {
        setSettingsError('');
        setBalanceEditMode(true);
    };

    if (!activeEmployee) {
        return <div className={styles.container}><p className={styles.noData}>برجاء اختيار موظف أولاً.</p></div>;
    }

    return (
        <div className={styles.container}>
            <EmployeeHeader />
            <div className={styles.sections}>
                {leaveSummaryError && <p className={styles.settingsError} role="alert">{leaveSummaryError}</p>}
                {canEdit && (
                    <Card
                        title="إعدادات الإجازات"
                        actions={
                            <Button
                                type="button"
                                variant="primary"
                                size="md"
                                aria-expanded={settingsVisible}
                                aria-controls="leave-settings-content"
                                onClick={() => setSettingsVisible(visible => !visible)}
                            >
                                {settingsVisible ? 'إخفاء الإعدادات' : 'إظهار الإعدادات'}
                            </Button>
                        }
                    >
                        <div id="leave-settings-content" hidden={!settingsVisible}>
                            {settingsError && <p className={styles.settingsError} role="alert">{settingsError}</p>}
                            <div className={styles.settingsGrid}>
                                <div className={styles.tierPanel}>
                                    <h3 className={styles.subTitle}>تفاصيل استحقاق الإجازات</h3>
                                    <p>العمر: {tierInfo?.age ?? '---'} سنة</p>
                                    <p>مدة الخدمة: {tierInfo?.serviceYears ?? '---'} سنة</p>
                                    <p>الفئة: {tierInfo?.tier ?? '---'}</p>
                                    <p>الاستحقاق الدوري: {tierInfo?.regular ?? '---'} يومًا</p>
                                    <p>الاستحقاق الطارئ: {tierInfo?.emergency ?? '---'} يومًا</p>
                                    {tierInfo?.precedence && <p className={styles.note}>قاعدة العمر 50 سنة فأكثر تسري أولوية مطلقة (45 دوري / 7 طارئة)</p>}
                                </div>
                                <div className={styles.formPanel}>
                                    <h3 className={styles.subTitle}>السياسة العامة للإجازات</h3>
                                    <form id="leave-policy-form" onSubmit={handleSavePolicy} className={styles.settingsForm}>
                                        <FormField label="بداية سنة الرصيد" type="date" value={policyData.balance_year_start} onChange={(e) => setPolicyData({ ...policyData, balance_year_start: e.target.value })} disabled={!policyEditMode} />
                                        <FormField label="نهاية سنة الرصيد" type="date" value={policyData.balance_year_end} onChange={(e) => setPolicyData({ ...policyData, balance_year_end: e.target.value })} disabled={!policyEditMode} />
                                        <FormField label="دوري أقل من سنة" type="number" value={policyData.tier_less_than_1_regular} onChange={(e) => setPolicyData({ ...policyData, tier_less_than_1_regular: e.target.value })} disabled={!policyEditMode} />
                                        <FormField label="طارئة أقل من سنة" type="number" value={policyData.tier_less_than_1_emergency} onChange={(e) => setPolicyData({ ...policyData, tier_less_than_1_emergency: e.target.value })} disabled={!policyEditMode} />
                                        <FormField label="دوري سنة إلى 9" type="number" value={policyData.tier_1_to_9_regular} onChange={(e) => setPolicyData({ ...policyData, tier_1_to_9_regular: e.target.value })} disabled={!policyEditMode} />
                                        <FormField label="طارئة سنة إلى 9" type="number" value={policyData.tier_1_to_9_emergency} onChange={(e) => setPolicyData({ ...policyData, tier_1_to_9_emergency: e.target.value })} disabled={!policyEditMode} />
                                        <FormField label="دوري 10 سنوات فأكثر" type="number" value={policyData.tier_10_plus_regular} onChange={(e) => setPolicyData({ ...policyData, tier_10_plus_regular: e.target.value })} disabled={!policyEditMode} />
                                        <FormField label="طارئة 10 سنوات فأكثر" type="number" value={policyData.tier_10_plus_emergency} onChange={(e) => setPolicyData({ ...policyData, tier_10_plus_emergency: e.target.value })} disabled={!policyEditMode} />
                                        <FormField label="دوري عمر 50+" type="number" value={policyData.tier_age_50_plus_regular} onChange={(e) => setPolicyData({ ...policyData, tier_age_50_plus_regular: e.target.value })} disabled={!policyEditMode} />
                                        <FormField label="طارئة عمر 50+" type="number" value={policyData.tier_age_50_plus_emergency} onChange={(e) => setPolicyData({ ...policyData, tier_age_50_plus_emergency: e.target.value })} disabled={!policyEditMode} />
                                    </form>
                                    <div className={styles.settingsActions}>
                                        <Button type="submit" form="leave-policy-form" variant="primary" size="md" disabled={!policyEditMode || policySaving}>{policySaving ? 'جاري الحفظ...' : 'حفظ التعديلات'}</Button>
                                        <Button type="button" variant="outline" size="md" onClick={handleEnablePolicyEdit} disabled={policyEditMode || policySaving}>تعديل السياسة الحالية</Button>
                                    </div>
                                </div>
                                <div className={styles.formPanel}>
                                    <h3 className={styles.subTitle}>رصيد الإجازات للموظف</h3>
                                    <form id="leave-balance-form" onSubmit={handleSaveBalance} className={styles.settingsForm}>
                                        <FormField label="الدوري السنوي" type="number" value={balanceData.regular_annual} onChange={(e) => setBalanceData({ ...balanceData, regular_annual: e.target.value })} disabled={!balanceEditMode} />
                                        <FormField label="الطارئة السنوي" type="number" value={balanceData.emergency_annual} onChange={(e) => setBalanceData({ ...balanceData, emergency_annual: e.target.value })} disabled={!balanceEditMode} />
                                        <FormField label="الرصيد المتبقي الدوري" type="number" value={balanceData.regular_balance} onChange={(e) => setBalanceData({ ...balanceData, regular_balance: e.target.value })} disabled={!balanceEditMode} />
                                        <FormField label="الرصيد المتبقي الطارئ" type="number" value={balanceData.emergency_balance} onChange={(e) => setBalanceData({ ...balanceData, emergency_balance: e.target.value })} disabled={!balanceEditMode} />
                                        <FormField label="بداية سنة الرصيد" type="date" value={balanceData.balance_year_start} onChange={(e) => setBalanceData({ ...balanceData, balance_year_start: e.target.value })} disabled={!balanceEditMode} />
                                        <FormField label="نهاية سنة الرصيد" type="date" value={balanceData.balance_year_end} onChange={(e) => setBalanceData({ ...balanceData, balance_year_end: e.target.value })} disabled={!balanceEditMode} />
                                    </form>
                                    <div className={styles.settingsActions}>
                                        <Button type="submit" form="leave-balance-form" variant="primary" size="md" disabled={!balanceEditMode || balanceSaving}>{balanceSaving ? 'جاري الحفظ...' : 'حفظ رصيد الموظف'}</Button>
                                        <Button type="button" variant="outline" size="md" onClick={handleEnableBalanceEdit} disabled={balanceEditMode || balanceSaving}>تعديل رصيد الموظف</Button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </Card>
                )}
<Card title="تسجيل الإجازات والغياب" className={styles.recordingCard} actions={
    canEdit ? (
        <Button type="submit" variant="primary" size="md" disabled={saving} form="leaves-form">
            {saving ? 'جاري الإرسال...' : 'إرسال طلب إجازة/ غياب'}
        </Button>
    ) : (
        <p className={styles.readonlyNote}>وضع العرض فقط</p>
    )
}>
    <div className={styles.recordingInner}>
        <form id="leaves-form" onSubmit={handleAdd} className={styles.recordForm}>
                            <div className={styles.fieldWrap}>
                                <label className={styles.fieldLabel}>النوع</label>
                                <select
                                    className={styles.leaveTypeSelect}
                                    value={newData.leave_type}
                                    onChange={(e) => { const v = e.target.value; setNewData({ ...newData, leave_type: v, penalty_number: v === 'غياب عن العمل' ? newData.penalty_number : '', penalty_custom: v === 'غياب عن العمل' ? newData.penalty_custom : '' }); }}
                                    disabled={!canEdit}
                                >
                                    <option value="">اختر النوع...</option>
                                    {leaveTypes.map(t => {
                                        let disabled = false;
                                        if (t === 'دوري') disabled = regularBalance <= 0;
                                        if (t === 'طارئة') disabled = emergencyBalance <= 0;
                                        if (t === 'اداء مناسك حج') disabled = hajjUsed;
                                        return <option key={t} value={t} disabled={disabled}>{t}</option>;
                                    })}
                                </select>
                                {newData.leave_type === 'غياب عن العمل' && (
                                    <div className={styles.fieldWrap}>
                                        <label className={styles.fieldLabel}>رقم الجزاء الموقع</label>
                                        <select
                                            className={styles.leaveTypeSelect}
                                            value={newData.penalty_number}
                                            onChange={(e) => { const v = e.target.value; setNewData({ ...newData, penalty_number: v, penalty_custom: v === 'رقم' ? newData.penalty_custom : '' }); }}
                                            disabled={!canEdit}
                                        >
                                            <option value="">اختر حالة الجزاء...</option>
                                            <option value="لم يتم توقيع الجزاء بعد">لم يتم توقيع الجزاء بعد</option>
                                            <option value="حفظ">حفظ</option>
                                            <option value="رقم">رقم</option>
                                        </select>
                                        {newData.penalty_number === 'رقم' && (
                                            <FormField label="أدخل رقم الجزاء" type="number" value={newData.penalty_custom} onChange={(e) => setNewData({ ...newData, penalty_custom: e.target.value })} disabled={!canEdit} />
                                        )}
                                        {!canEdit && <span className={styles.readonlyNote}>وضع العرض فقط</span>}
                                    </div>
                                )}
                                {!canEdit && <span className={styles.readonlyNote}>وضع العرض فقط</span>}
                                {regularBalance <= 0 && <span className={styles.hint}>الرصيد الدوري منتهي</span>}
                                {emergencyBalance <= 0 && <span className={styles.hint}>الرصيد الطارئ منتهي</span>}
                                {hajjUsed && <span className={styles.hint}>إجازة/ غياب الحج مستخدمة مسبقاً (مرة واحدة مدى الحياة)</span>}
                            </div>
                            <FormField label="تاريخ البدء" type="date" value={newData.start_date} onChange={(e) => handleDateChange('start_date', e.target.value)} disabled={!canEdit} required />
                            <FormField label="تاريخ الانتهاء" type="date" value={newData.end_date} onChange={(e) => handleDateChange('end_date', e.target.value)} disabled={!canEdit} required />
                            <FormField label="المدة (بالأيام)" type="number" value={newData.duration} readOnly disabled={!canEdit} />
                            <div className={styles.fullWidth}>
                                <FormField label="الملاحظات" type="textarea" value={newData.notes} onChange={(e) => setNewData({ ...newData, notes: e.target.value })} disabled={!canEdit} />
                            </div>
                        </form>
                        <div className={styles.tableWrap}>
                            <table className={`${styles.table} ${canArchive ? styles.tableWithArchive : styles.tableWithoutArchive}`}>
                                <thead>
                                    <tr>
                                        <th>معرّف السجل</th>
                                        <th>النوع</th>
                                        <th>البداية</th>
                                        <th>النهاية</th>
                                        <th>المدة</th>
                                        <th>رقم الجزاء</th>
                                        <th>المتبقي</th>
                                        <th>الحالة</th>
                                        {canArchive && <th>حالة الأرشفة</th>}
                                        <th>الإجراءات</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {records.length > 0 ? records.map(reg => {
                                        const statusInfo = getLeaveStatus(reg.start_date, reg.end_date);
                                        const duration = calculateDuration(reg.start_date, reg.end_date);
                                        const remaining = getRemainingDays(reg.end_date);
                                        const archiveCategoryCode = getLeaveArchiveCategoryCode(reg.leave_type);
                                        const archiveDocument = canArchive ? getArchiveDocument(reg) : null;
                                        const canModifyDocument = archiveDocument && canModifyArchiveDocument(archiveDocument);
                                        return (
                                            <tr key={reg.leave_id}>
                                                <td>{reg.leave_id}</td>
                                                <td>{reg.leave_type}</td>
                                                <td>{new Date(reg.start_date).toLocaleDateString('ar-EG')}</td>
                                                <td>{new Date(reg.end_date).toLocaleDateString('ar-EG')}</td>
                                                <td>{duration} يوم</td>
                                                <td>
                                                    {reg.penalty_number === 'رقم' && reg.penalty_custom ? reg.penalty_custom : reg.penalty_number || '—'}
                                                </td>
                                                <td>{remaining} يوم</td>
                                                <td>
                                                    <span className={`${styles.statusBadge} ${styles[statusInfo.class]}`}>{statusInfo.text}</span>
                                                </td>
                                                {canArchive && (
                                                    <td>
                                                        {archiveStatusLoading ? (
                                                            'جاري التحميل...'
                                                        ) : archiveStatusError ? (
                                                            <span style={{ color: 'var(--danger)' }}>{archiveStatusError}</span>
                                                        ) : archiveDocument ? (
                                                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem' }}>
                                                                <span style={{ color: ARCHIVE_STATUS_COLORS[archiveDocument.status] || '#64748b', background: '#f1f5f9', borderRadius: '999px', padding: '0.25rem 0.65rem', fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                                                    {ARCHIVE_STATUS_LABELS[archiveDocument.status] || archiveDocument.status}
                                                                </span>
                                                                <small style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                                                    رقم الأرشيف: {archiveDocument.archive_number || `LEAVE-${reg.leave_id}`}
                                                                </small>
                                                            </div>
                                                        ) : (
                                                            <span style={{ color: 'var(--text-muted)' }}>لا يوجد مستند مؤرشف</span>
                                                        )}
                                                    </td>
                                                )}
                                                <td className={styles.actionsTd}>
                                                    <div className={styles.actionsWrap}>
                                                    {canEdit && (
                                                        <Button onClick={() => handleEditPenalty(reg.leave_id)} variant="success" size="sm">تعديل</Button>
                                                    )}
                                                    {canDelete && (
                                                        <Button
                                                            onClick={() => handleDelete(reg.leave_id)}
                                                            disabled={deletingLeaveId === reg.leave_id}
                                                            variant="danger"
                                                            size="sm"
                                                        >
                                                            {deletingLeaveId === reg.leave_id ? 'جاري الحذف...' : 'حذف'}
                                                        </Button>
                                                    )}
                                                    {canArchive && !archiveStatusLoading && !archiveStatusError && !archiveDocument && (
                                                        <Button
                                                            type="button"
                                                            variant="primary"
                                                            size="sm"
                                                            onClick={() => setArchiveModal({ record: reg, categoryCode: archiveCategoryCode, document: null, mode: 'create' })}
                                                        >
                                                            أرشفة الإجازة
                                                        </Button>
                                                    )}
                                                    {canArchive && canModifyDocument && (
                                                        <>
                                                            <Button
                                                                type="button"
                                                                variant="primary"
                                                                size="sm"
                                                                onClick={() => setArchiveModal({ record: reg, categoryCode: archiveCategoryCode, document: archiveDocument, mode: 'append' })}
                                                            >
                                                                رفع ملف آخر
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                size="sm"
                                                                onClick={() => setArchiveModal({ record: reg, categoryCode: archiveCategoryCode, document: archiveDocument, mode: 'edit' })}
                                                            >
                                                                تعديل المسودة
                                                            </Button>
                                                        </>
                                                    )}
                                                    {canArchive && archiveDocument && archiveDocument.status !== 'deleted' && (
                                                        <Button
                                                            type="button"
                                                            variant="secondary"
                                                            size="sm"
                                                            onClick={() => printArchiveDocument(archiveDocument.document_id)}
                                                        >
                                                            طباعة
                                                        </Button>
                                                    )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    }) : (
                                        <tr><td colSpan={9 + Number(canArchive)} className={styles.noData}>لا يوجد سجلات إجازات</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        {editPenaltyId && (
                            <div ref={editLeavePanelRef} className={styles.editPanel}>
                                <h3 className={styles.subTitle}>تعديل سجل إجازة/ غياب</h3>
                                <form className={styles.editForm} onSubmit={(e) => e.preventDefault()}>
                                    <div className={styles.fieldWrap}>
                                        <label className={styles.fieldLabel}>نوع إجازة/ غياب</label>
                                        <select
                                            className={styles.leaveTypeSelect}
                                            value={editPenaltyData.leave_type}
                                            onChange={(e) => {
                                                const v = e.target.value;
                                                setEditPenaltyData({ ...editPenaltyData, leave_type: v, penalty_number: v === 'غياب عن العمل' ? editPenaltyData.penalty_number : '', penalty_custom: v === 'غياب عن العمل' ? editPenaltyData.penalty_custom : '' });
                                            }}
                                            disabled={!canEdit}
                                        >
                                            <option value="">اختر نوع إجازة/ غياب...</option>
                                            {leaveTypes.map(t => {
                                                let disabled = false;
                                                if (t === 'دوري') disabled = regularBalance <= 0;
                                                if (t === 'طارئة') disabled = emergencyBalance <= 0;
                                                if (t === 'اداء مناسك حج') disabled = hajjUsed;
                                                return <option key={t} value={t} disabled={disabled}>{t}</option>;
                                            })}
                                        </select>
                                        {editPenaltyData.leave_type === 'غياب عن العمل' && (
                                            <div className={styles.fieldWrap}>
                                                <label className={styles.fieldLabel}>رقم الجزاء الموقع</label>
                                                <select
                                                    className={styles.leaveTypeSelect}
                                                    value={editPenaltyData.penalty_number}
                                                    onChange={(e) => { const v = e.target.value; setEditPenaltyData({ ...editPenaltyData, penalty_number: v, penalty_custom: v === 'رقم' ? editPenaltyData.penalty_custom : '' }); }}
                                                    disabled={!canEdit}
                                                >
                                                    <option value="">اختر حالة الجزاء...</option>
                                                    <option value="لم يتم توقيع الجزاء بعد">لم يتم توقيع الجزاء بعد</option>
                                                    <option value="حفظ">حفظ</option>
                                                    <option value="رقم">رقم</option>
                                                </select>
                                                {editPenaltyData.penalty_number === 'رقم' && (
                                                    <FormField label="أدخل رقم الجزاء" type="number" value={editPenaltyData.penalty_custom} onChange={(e) => setEditPenaltyData({ ...editPenaltyData, penalty_custom: e.target.value })} disabled={!canEdit} />
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    <FormField label="تاريخ البدء" type="date" value={editPenaltyData.start_date} onChange={(e) => setEditPenaltyData({ ...editPenaltyData, start_date: e.target.value })} disabled={!canEdit} required />
                                    <FormField label="تاريخ الانتهاء" type="date" value={editPenaltyData.end_date} onChange={(e) => setEditPenaltyData({ ...editPenaltyData, end_date: e.target.value })} disabled={!canEdit} required />
                                    <FormField label="المدة (بالأيام)" type="number" value={editPenaltyData.duration} onChange={(e) => setEditPenaltyData({ ...editPenaltyData, duration: e.target.value })} disabled={!canEdit} />
                                    <div className={styles.fullWidth}>
                                        <FormField label="الملاحظات" type="textarea" value={editPenaltyData.notes} onChange={(e) => setEditPenaltyData({ ...editPenaltyData, notes: e.target.value })} disabled={!canEdit} />
                                    </div>
                                    <div className={styles.editActions}>
                                        <Button type="button" variant="primary" size="sm" onClick={() => handleSavePenalty(editPenaltyId)} disabled={saving}>{saving ? 'جاري الحفظ...' : 'حفظ التعديل'}</Button>
                                        <Button type="button" variant="outline" size="sm" onClick={() => setEditPenaltyId(null)}>إلغاء</Button>
                                    </div>
                                </form>
                            </div>
                        )}
                    </div>
                </Card>
            </div>

            {archiveModal && (
                <ArchivePanel
                    key={`${archiveModal.mode}-${archiveModal.document?.document_id || archiveModal.record.leave_id}`}
                    open
                    compactUpload
                    compactMode={archiveModal.mode}
                    existingDocument={archiveModal.document}
                    sourceModule="leaves"
                    categoryCode={archiveModal.categoryCode}
                    sourceRecordId={archiveModal.record.leave_id}
                    loadOnMount={false}
                    onUploaded={loadArchiveDocuments}
                    onClose={() => setArchiveModal(null)}
                />
            )}
        </div>
    );
}
