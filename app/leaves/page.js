"use client";
import { useState, useEffect } from 'react';
import { useEmployee } from '@/context/EmployeeContext';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/utils/api';
import EmployeeHeader from '@/components/EmployeeHeader';
import Card from '@/components/Card';
import FormField from '@/components/FormField';
import styles from './page.module.css';

const API = 'http://localhost:5001';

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

export default function LeavesPage() {
    const { activeEmployee, leaveSummary, leaveSummaryError, refreshLeaveSummary } = useEmployee();
    const { hasRole } = useAuth();
    const canEdit = hasRole(['ADMIN', 'MANAGER']);
    const canDelete = hasRole(['ADMIN']);

    const [records, setRecords] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [leaveTypes, setLeaveTypes] = useState([]);
    const [newData, setNewData] = useState({ leave_type: '', start_date: '', end_date: '', duration: '', notes: '' });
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

    useEffect(() => {
        if (activeEmployee) fetchRecords();
    }, [activeEmployee]);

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
        if (!newData.leave_type) { alert('برجاء اختيار نوع الإجازة'); return; }
        if (!newData.start_date || !newData.end_date) { alert('برجاء تحديد تاريخي البداية والنهاية'); return; }
        if (new Date(newData.end_date) < new Date(newData.start_date)) { alert('تاريخ الانتهاء يجب أن يكون بعد أو مساوٍ لتاريخ البدء'); return; }
        const duration = Number(newData.duration || 0);
        if (!Number.isInteger(duration) || duration <= 0) { alert('المدة غير صالحة'); return; }
        if (hasOverlap(newData.start_date, newData.end_date)) { alert('ممنوع اضافة اجازة على اجازة سارية أو مؤجلة'); return; }
        if (newData.leave_type === 'دوري' && duration > regularBalance) { alert('رصيد الإجازات الدوري غير كافٍ'); return; }
        if (newData.leave_type === 'طارئة' && duration > emergencyBalance) { alert('رصيد الإجازات الطارئة غير كافٍ'); return; }
        if (newData.leave_type === 'اداء مناسك حج' && hajjUsed) { alert('تم أداء مناسك الحج سابقاً للموظف، لا يمكن إضافة إجازة حج مرة أخرى'); return; }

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
                    notes: newData.notes
                })
            });
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.message || 'تعذر تسجيل الإجازة');
            }
            setNewData({ leave_type: '', start_date: '', end_date: '', duration: '', notes: '' });
            await refreshLeaveSummary();
            fetchRecords();
        } catch (error) {
            console.error(error);
            alert(error.message || 'تعذر تسجيل الإجازة');
        } finally { setSaving(false); }
    };

    const handleDelete = async (id) => {
        if (!canDelete) return;
        if (!confirm('هل أنت متأكد من حذف هذا السجل؟')) return;
        try {
            await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/leaves/${id}`, { method: 'DELETE' });
            await refreshLeaveSummary();
            fetchRecords();
        } catch (error) { console.error(error); }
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
                            <button
                                type="button"
                                className={styles.settingsToggleBtn}
                                aria-expanded={settingsVisible}
                                aria-controls="leave-settings-content"
                                onClick={() => setSettingsVisible(visible => !visible)}
                            >
                                {settingsVisible ? 'إخفاء الإعدادات' : 'إظهار الإعدادات'}
                            </button>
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
                                        <button type="submit" form="leave-policy-form" className={styles.settingsSaveBtn} disabled={!policyEditMode || policySaving}>{policySaving ? 'جاري الحفظ...' : 'حفظ التعديلات'}</button>
                                        <button type="button" className={styles.settingsSaveBtn} onClick={handleEnablePolicyEdit} disabled={policyEditMode || policySaving}>تعديل السياسة الحالية</button>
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
                                        <button type="submit" form="leave-balance-form" className={styles.settingsSaveBtn} disabled={!balanceEditMode || balanceSaving}>{balanceSaving ? 'جاري الحفظ...' : 'حفظ رصيد الموظف'}</button>
                                        <button type="button" className={styles.settingsSaveBtn} onClick={handleEnableBalanceEdit} disabled={balanceEditMode || balanceSaving}>تعديل رصيد الموظف</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </Card>
                )}
                <Card title="تسجيل الإجازات" className={styles.recordingCard}>
                    <div className={styles.recordingInner}>
                        <form onSubmit={handleAdd} className={styles.recordForm}>
                            <div className={styles.fieldWrap}>
                                <label className={styles.fieldLabel}>نوع الإجازة</label>
                                <select
                                    className={styles.leaveTypeSelect}
                                    value={newData.leave_type}
                                    onChange={(e) => setNewData({ ...newData, leave_type: e.target.value })}
                                    disabled={!canEdit}
                                >
                                    <option value="">اختر نوع الإجازة...</option>
                                    {leaveTypes.map(t => {
                                        let disabled = false;
                                        if (t === 'دوري') disabled = regularBalance <= 0;
                                        if (t === 'طارئة') disabled = emergencyBalance <= 0;
                                        if (t === 'اداء مناسك حج') disabled = hajjUsed;
                                        return <option key={t} value={t} disabled={disabled}>{t}</option>;
                                    })}
                                </select>
                                {!canEdit && <span className={styles.readonlyNote}>وضع العرض فقط</span>}
                                {regularBalance <= 0 && <span className={styles.hint}>الرصيد الدوري منتهي</span>}
                                {emergencyBalance <= 0 && <span className={styles.hint}>الرصيد الطارئ منتهي</span>}
                                {hajjUsed && <span className={styles.hint}>الإجازة الحج مستخدمة مسبقاً (مرة واحدة مدى الحياة)</span>}
                            </div>
                            <FormField label="تاريخ البدء" type="date" value={newData.start_date} onChange={(e) => handleDateChange('start_date', e.target.value)} disabled={!canEdit} required />
                            <FormField label="تاريخ الانتهاء" type="date" value={newData.end_date} onChange={(e) => handleDateChange('end_date', e.target.value)} disabled={!canEdit} required />
                            <FormField label="المدة (بالأيام)" type="number" value={newData.duration} readOnly disabled={!canEdit} />
                            <div className={styles.fullWidth}>
                                <FormField label="الملاحظات" type="textarea" value={newData.notes} onChange={(e) => setNewData({ ...newData, notes: e.target.value })} disabled={!canEdit} />
                            </div>
                            {canEdit ? (
                                <button type="submit" className={styles.saveBtn} disabled={saving}>{saving ? 'جاري الإرسال...' : 'إرسال طلب الإجازة'}</button>
                            ) : (
                                <p className={styles.readonlyNote}>وضع العرض فقط</p>
                            )}
                        </form>
                        <div className={styles.tableWrap}>
                            <table className={styles.table}>
                                <thead>
                                    <tr>
                                        <th>النوع</th>
                                        <th>البداية</th>
                                        <th>النهاية</th>
                                        <th>المدة</th>
                                        <th>المتبقي</th>
                                        <th>الحالة</th>
                                        {canDelete && <th>الإجراءات</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {records.length > 0 ? records.map(reg => {
                                        const statusInfo = getLeaveStatus(reg.start_date, reg.end_date);
                                        const duration = calculateDuration(reg.start_date, reg.end_date);
                                        const remaining = getRemainingDays(reg.end_date);
                                        return (
                                            <tr key={reg.leave_id}>
                                                <td>{reg.leave_type}</td>
                                                <td>{new Date(reg.start_date).toLocaleDateString('ar-EG')}</td>
                                                <td>{new Date(reg.end_date).toLocaleDateString('ar-EG')}</td>
                                                <td>{duration} يوم</td>
                                                <td>{remaining} يوم</td>
                                                <td>
                                                    <span className={`${styles.statusBadge} ${styles[statusInfo.class]}`}>{statusInfo.text}</span>
                                                </td>
                                                {canDelete && (
                                                    <td>
                                                        <button onClick={() => handleDelete(reg.leave_id)} className={styles.delBtn}>حذف</button>
                                                    </td>
                                                )}
                                            </tr>
                                        );
                                    }) : (
                                        <tr><td colSpan={canDelete ? "7" : "6"} className={styles.noData}>لا يوجد سجلات إجازات</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </Card>
            </div>
        </div>
    );
}
