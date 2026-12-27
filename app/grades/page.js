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

const GRADE_LEVELS = [
    'الممتازة', 'العالية', 'مدير عام', 'الأولى (أ)', 'الأولى (ب)', 'الثانية (أ)', 'الثانية (ب)',
    'الثالثة (أ)', 'الثالثة (ب)', 'الثالثة (ج)', 'الرابعة (أ)', 'الرابعة (ب)', 'الخامسة (أ)',
    'الخامسة (ب)', 'السادسة (أ)', 'السادسة (ب)'
];

const isHigherGrade = (previousGrade, nextGrade) => {
    const previousRank = GRADE_LEVELS.indexOf(previousGrade);
    const nextRank = GRADE_LEVELS.indexOf(nextGrade);
    return previousRank >= 0 && nextRank >= 0 && nextRank < previousRank;
};

const GRADE_OPTIONS = [{ label: '--- اختر الدرجة ---', value: '' }, ...GRADE_LEVELS.map(g => ({ label: g, value: g }))];

const FUNCTIONAL_GROUPS = [
    { label: 'تخصصية', value: 'تخصصية' },
    { label: 'كتابية', value: 'كتابية' },
    { label: 'فنية', value: 'فنية' },
    { label: 'حرفية', value: 'حرفية' },
    { label: 'خدمة معاونة', value: 'خدمة معاونة' }
];

const MOVEMENT_TYPES = [
    { label: 'ترقية بالأقدمية/المدة', value: 'ترقية بالأقدمية/المدة' },
    { label: 'ترقية بالاختيار', value: 'ترقية بالاختيار' },
    { label: 'تسوية مؤهل/درجة', value: 'تسوية مؤهل/درجة' }
];

const GRADE_HISTORY_ARCHIVE_CATEGORIES = {
    'ترقية بالأقدمية/المدة': 'grade-seniority-promotion',
    'ترقية بالاختيار': 'grade-selection-promotion',
    'تسوية مؤهل/درجة': 'grade-qualification-settlement'
};

const PERMANENT_GRADE_FIELDS = [
    'functional_group', 'qualitative_group', 'appointed_grade', 'appointed_grade_date'
];

const PROMOTION_GRADE_FIELDS = [
    'current_grade', 'promotion_date', 'settlement_date', 'movement_type',
    'decision_number', 'decision_date', 'notes'
];

const TOP_OF_LADDER = 'نهاية السلم المحدد للمجموعة';

const pad = (n) => String(n).padStart(2, '0');

const parseDate = (dateStr) => {
    if (!dateStr) return null;
    const [y, m, d] = String(dateStr).split('-').map(Number);
    return new Date(y, m - 1, d);
};

const formatDate = (date) => {
    if (!(date instanceof Date) || isNaN(date)) return null;
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const addYears = (dateStr, years) => {
    if (!dateStr) return null;
    const [y, m, d] = String(dateStr).split('-').map(Number);
    const trial = new Date(y + years, m - 1, d);
    if (trial.getMonth() !== m - 1) {
        return new Date(y + years, m, 0);
    }
    return trial;
};

const daysBetween = (fromDateStr, toDateStr) => {
    const from = parseDate(fromDateStr);
    const to = parseDate(toDateStr);
    if (!from || !to) return null;
    return Math.round((to - from) / (1000 * 60 * 60 * 24));
};

const todayString = () => {
    const today = new Date();
    return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
};

const KNOWN_GRADES = new Set(GRADE_LEVELS);

const DURATION_BY_GROUP = {
    تخصصية: {
        'الثالثة (ج)': { next_grade: 'الثالثة (ب)', durationYears: 3 },
        'الثالثة (ب)': { next_grade: 'الثالثة (أ)', durationYears: 3 },
        'الثالثة (أ)': { next_grade: 'الثانية (ب)', durationYears: 3 },
        'الثانية (ب)': { next_grade: 'الثانية (أ)', durationYears: 3 },
        'الثانية (أ)': { next_grade: 'الأولى (ب)', durationYears: 3 },
        'الأولى (ب)': { next_grade: 'الأولى (أ)', durationYears: 1 }
    },
    كتابية: {
        'الرابعة (ب)': { next_grade: 'الرابعة (أ)', durationYears: 3 },
        'الرابعة (أ)': { next_grade: 'الثالثة (ج)', durationYears: 3 },
        'الثالثة (ج)': { next_grade: 'الثالثة (ب)', durationYears: 3 },
        'الثالثة (ب)': { next_grade: 'الثالثة (أ)', durationYears: 3 },
        'الثالثة (أ)': { next_grade: 'الثانية (ب)', durationYears: 3 },
        'الثانية (ب)': { next_grade: 'الثانية (أ)', durationYears: 3 },
        'الثانية (أ)': { next_grade: 'الأولى (ب)', durationYears: 3 },
        'الأولى (ب)': { next_grade: 'الأولى (أ)', durationYears: 3 }
    },
    فنية: {
        'الرابعة (ب)': { next_grade: 'الرابعة (أ)', durationYears: 3 },
        'الرابعة (أ)': { next_grade: 'الثالثة (ج)', durationYears: 3 },
        'الثالثة (ج)': { next_grade: 'الثالثة (ب)', durationYears: 3 },
        'الثالثة (ب)': { next_grade: 'الثالثة (أ)', durationYears: 3 },
        'الثالثة (أ)': { next_grade: 'الثانية (ب)', durationYears: 3 },
        'الثانية (ب)': { next_grade: 'الثانية (أ)', durationYears: 3 },
        'الأولى (ب)': { next_grade: 'الأولى (أ)', durationYears: 3 }
    },
    حرفية: {
        'السادسة (ب)': { next_grade: 'السادسة (أ)', durationYears: 3 },
        'السادسة (أ)': { next_grade: 'الخامسة (ب)', durationYears: 3 },
        'الرابعة (ب)': { next_grade: 'الرابعة (أ)', durationYears: 3 },
        'الرابعة (أ)': { next_grade: 'الثالثة (ج)', durationYears: 3 },
        'الثالثة (ج)': { next_grade: 'الثالثة (ب)', durationYears: 3 },
        'الثالثة (ب)': { next_grade: 'الثالثة (أ)', durationYears: 3 }
    },
    'خدمة معاونة': {
        'السادسة (ب)': { next_grade: 'السادسة (أ)', durationYears: 3 },
        'الرابعة (ب)': { next_grade: 'الرابعة (أ)', durationYears: 3 },
        'الرابعة (أ)': { next_grade: 'الثالثة (ج)', durationYears: 3 },
        'الثالثة (ج)': { next_grade: 'الثالثة (ب)', durationYears: 3 },
        'الثالثة (ب)': { next_grade: 'الثالثة (أ)', durationYears: 3 }
    }
};

const calculatePreview = ({ functional_group, current_grade, startDate }) => {
    if (!current_grade || !startDate) return null;
    const groupDuration = DURATION_BY_GROUP[functional_group];
    if (!groupDuration) {
        return { next_grade: null, estimated_eligibility_date: null, status: 'يتطلب مراجعة شؤون العاملين', topOfLadder: false };
    }
    const entry = groupDuration[current_grade];
    if (!entry) {
        if (KNOWN_GRADES.has(current_grade)) {
            return { next_grade: null, estimated_eligibility_date: null, status: 'مكتمل البيانات', topOfLadder: true };
        }
        return { next_grade: null, estimated_eligibility_date: null, status: 'يتطلب مراجعة شؤون العاملين', topOfLadder: false };
    }
    const estimated = addYears(startDate, entry.durationYears);
    return {
        next_grade: entry.next_grade,
        estimated_eligibility_date: formatDate(estimated),
        status: 'مكتمل البيانات',
        topOfLadder: false,
        time_in_grade_days: daysBetween(startDate, todayString()),
        required_duration_days: daysBetween(startDate, formatDate(estimated))
    };
};

const getPreviousGrades = (functionalGroup, currentGrade) => {
    const groupDuration = DURATION_BY_GROUP[functionalGroup];
    if (!groupDuration || !currentGrade) return {};

    const previousGrade = Object.entries(groupDuration)
        .find(([, entry]) => entry.next_grade === currentGrade)?.[0];
    const previousPreviousGrade = previousGrade
        ? Object.entries(groupDuration).find(([, entry]) => entry.next_grade === previousGrade)?.[0]
        : null;

    return {
        previous_grade: previousGrade || null,
        previous_previous_grade: previousPreviousGrade || null
    };
};

const formatDateForInput = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return isNaN(d) ? '' : d.toISOString().split('T')[0];
};

const formatDateDisplay = (dateStr) => {
    if (!dateStr) return '---';
    const d = new Date(dateStr);
    return isNaN(d) ? '---' : d.toLocaleDateString('ar-EG');
};

export default function GradesPage() {
    const { activeEmployee, refreshEmployeeHeaderData } = useEmployee();
    const { user, hasRole } = useAuth();
    const canEdit = hasRole(['ADMIN', 'MANAGER']);
    const canArchive = hasRole(['ARCHIVER', 'MANAGER', 'ADMIN']);
    const canManageArchive = hasRole(['MANAGER', 'ADMIN']);
    const showActions = canEdit || canArchive;

    const [gradeData, setGradeData] = useState({
        functional_group: '', qualitative_group: '', appointed_grade: '', appointed_grade_date: '',
        third_grade_date: '', settlement_date: '', previous_previous_grade: '', previous_grade: '',
        current_grade: '', initial_promotion_date: '', promotion_date: '', movement_type: '',
        decision_number: '', decision_date: '', notes: ''
    });
    const [promotionFormData, setPromotionFormData] = useState(null);
    const [gradeHistory, setGradeHistory] = useState([]);
    const [qualitativeOptions, setQualitativeOptions] = useState([]);
    const [workStartDate, setWorkStartDate] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [functionalGroupCanonical, setFunctionalGroupCanonical] = useState(null);
    const [eligibility, setEligibility] = useState(null);
    const [archiveDocuments, setArchiveDocuments] = useState([]);
    const [archiveStatusLoading, setArchiveStatusLoading] = useState(false);
    const [archiveStatusError, setArchiveStatusError] = useState(null);
    const [archiveModal, setArchiveModal] = useState(null);
    const [deletingHistoryId, setDeletingHistoryId] = useState(null);
    const [editingHistory, setEditingHistory] = useState(null);
    const [savingHistoryEdit, setSavingHistoryEdit] = useState(false);
    const historyEditAnchorRef = useRef(null);
    const promotionFormValues = promotionFormData || gradeData;

    useEffect(() => {
        if (!activeEmployee) return;
        setLoading(true);
        setWorkStartDate('');
        setGradeData((prev) => ({ ...prev, appointed_grade_date: '' }));
        let cancelled = false;
        const load = async () => {
            try {
                const [gradesRes, qualRes, historyRes, appointmentsRes] = await Promise.all([
                    apiFetch(`/api/details/${activeEmployee.employee_id}/grades`),
                    apiFetch(`/api/reference-data/values?category=qualitative_group`),
                    apiFetch(`/api/details/${activeEmployee.employee_id}/grade-history`),
                    apiFetch(`/api/details/${activeEmployee.employee_id}/appointments`)
                ]);
                if (cancelled) return;
                if (gradesRes.ok) {
                    const data = await gradesRes.json();
                    if (data) {
                        setGradeData({
                            functional_group: data.functional_group || '',
                            qualitative_group: data.qualitative_group || '',
                            appointed_grade: data.appointed_grade || '',
                            appointed_grade_date: formatDateForInput(data.appointed_grade_date),
                            third_grade_date: formatDateForInput(data.third_grade_date),
                            settlement_date: formatDateForInput(data.settlement_date),
                            previous_previous_grade: data.previous_previous_grade || '',
                            previous_grade: data.previous_grade || '',
                            current_grade: data.current_grade || '',
                            initial_promotion_date: formatDateForInput(data.initial_promotion_date),
                            promotion_date: formatDateForInput(data.promotion_date),
                            movement_type: data.movement_type || '',
                            decision_number: data.decision_number || '',
                            decision_date: formatDateForInput(data.decision_date),
                            notes: data.notes || ''
                        });
                        setFunctionalGroupCanonical(data.functional_group_canonical || null);
                        setEligibility({
                            next_grade: data.next_grade,
                            estimated_eligibility_date: data.estimated_eligibility_date,
                            status: data.status,
                            time_in_grade_days: data.time_in_grade_days,
                            required_duration_days: data.required_duration_days
                        });
                    }
                }
                if (qualRes.ok) {
                    const values = await qualRes.json();
                    setQualitativeOptions(Array.isArray(values) ? values.map(v => ({ label: v.label || v.value, value: v.value })) : []);
                }
                if (historyRes.ok) {
                    const history = await historyRes.json();
                    setGradeHistory(Array.isArray(history) ? history : []);
                }
                if (appointmentsRes.ok) {
                    const appointment = await appointmentsRes.json();
                    const date = formatDateForInput(appointment?.work_start_date);
                    setWorkStartDate(date);
                    setGradeData((prev) => ({ ...prev, appointed_grade_date: date }));
                } else {
                    console.error('Failed to fetch appointment data:', appointmentsRes.status);
                    setGradeData((prev) => ({ ...prev, appointed_grade_date: '' }));
                }
            } catch (error) {
                console.error('Fetch failed:', error);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        load();
        return () => { cancelled = true; };
    }, [activeEmployee]);

    useEffect(() => {
        if (editingHistory) {
            historyEditAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [editingHistory]);

    const handleSave = async (e, fields) => {
        e.preventDefault();
        if (!canEdit) return;
        const isPromotionSave = fields.includes('current_grade');
        const sourceData = isPromotionSave
            ? promotionFormValues
            : gradeData;
        if (isPromotionSave) {
            const previousGrade = gradeData.current_grade || gradeData.appointed_grade;
            if (!previousGrade) {
                alert('يجب تسجيل درجة التعيين قبل إضافة ترقية');
                return;
            }
            if (!isHigherGrade(previousGrade, sourceData.current_grade)) {
                alert('لا يمكن تسجيل ترقية إلى الدرجة نفسها أو درجة أقل');
                return;
            }
        }
        setSaving(true);
        try {
            const payload = Object.fromEntries(fields.map((field) => [
                field,
                field === 'appointed_grade_date' ? workStartDate : sourceData[field]
            ]));
            if (isPromotionSave) {
                payload.functional_group = gradeData.functional_group;
                payload.appointed_grade = gradeData.appointed_grade;
            }
            const res = await apiFetch(`/api/details/${activeEmployee.employee_id}/grades`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!res.ok) {
                alert(data.message || 'فشل حفظ البيانات');
                return;
            }
            if (isPromotionSave) {
                setPromotionFormData(Object.fromEntries(PROMOTION_GRADE_FIELDS.map((field) => [field, ''])));
            }
            alert('تم حفظ البيانات بنجاح');
            await fetchRecords();
        } catch (error) {
            console.error('Save failed:', error);
            alert(`فشل حفظ البيانات: ${error.message}`);
        } finally {
            setSaving(false);
        }
    };

    const fetchRecords = async () => {
        if (!activeEmployee) return;
        try {
            const gradesRes = await apiFetch(`/api/details/${activeEmployee.employee_id}/grades`);
            const historyRes = await apiFetch(`/api/details/${activeEmployee.employee_id}/grade-history`);
            if (gradesRes.ok) {
                const data = await gradesRes.json();
                if (data) {
                    setGradeData({
                        functional_group: data.functional_group || '',
                        qualitative_group: data.qualitative_group || '',
                        appointed_grade: data.appointed_grade || '',
                        appointed_grade_date: workStartDate,
                        third_grade_date: formatDateForInput(data.third_grade_date),
                        settlement_date: formatDateForInput(data.settlement_date),
                        previous_previous_grade: data.previous_previous_grade || '',
                        previous_grade: data.previous_grade || '',
                        current_grade: data.current_grade || '',
                        initial_promotion_date: formatDateForInput(data.initial_promotion_date),
                        promotion_date: formatDateForInput(data.promotion_date),
                        movement_type: data.movement_type || '',
                        decision_number: data.decision_number || '',
                        decision_date: formatDateForInput(data.decision_date),
                        notes: data.notes || ''
                    });
                    setFunctionalGroupCanonical(data.functional_group_canonical || null);
                    setEligibility({
                        next_grade: data.next_grade,
                        estimated_eligibility_date: data.estimated_eligibility_date,
                        status: data.status,
                        time_in_grade_days: data.time_in_grade_days,
                        required_duration_days: data.required_duration_days
                    });
                }
            }
            if (historyRes.ok) {
                const history = await historyRes.json();
                setGradeHistory(Array.isArray(history) ? history : []);
            }
            await refreshEmployeeHeaderData();
        } catch (error) {
            console.error('Fetch failed:', error);
        }
    };

    const loadGradeArchiveDocuments = useCallback(async () => {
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
            const categoryCodes = [...new Set(Object.values(GRADE_HISTORY_ARCHIVE_CATEGORIES))];
            const responses = await Promise.all(categoryCodes.map((categoryCode) => (
                apiFetch(`/api/archive/${employeeId}/documents?category_code=${categoryCode}`)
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
            setArchiveDocuments(documents.filter((document) => document.source_module === 'grade-history'));
        } catch (error) {
            console.error('Failed to load grade archive documents:', error);
            setArchiveStatusError('تعذر تحميل حالة الأرشفة');
        } finally {
            setArchiveStatusLoading(false);
        }
    }, [activeEmployee?.employee_id, canArchive]);

    useEffect(() => {
        loadGradeArchiveDocuments();
    }, [loadGradeArchiveDocuments]);

    const getGradeArchiveDocument = (record, categoryCode) => archiveDocuments.find((document) => (
        document.source_module === 'grade-history'
        && String(document.source_record_id) === String(record.history_id)
        && document.category_code === categoryCode
    ));

    const canModifyArchiveDocument = (document) => (
        ['draft', 'pending-review', 'rejected'].includes(document.status)
        && (canManageArchive || String(document.created_by) === String(user?.id ?? user?.employee_id))
    );

    const handleEditHistory = (record) => {
        setEditingHistory({
            history_id: record.history_id,
            from_grade: record.from_grade || (Number(record.history_id) === Number(firstGradeHistoryId) ? gradeData.appointed_grade : ''),
            to_grade: record.to_grade || '',
            functional_group: record.functional_group || '',
            movement_type: record.movement_type || '',
            promotion_date: formatDateForInput(record.promotion_date),
            settlement_date: formatDateForInput(record.settlement_date),
            decision_number: record.decision_number || '',
            decision_date: formatDateForInput(record.decision_date),
            notes: record.notes || ''
        });
    };

    const handleSaveHistoryEdit = async (e) => {
        e.preventDefault();
        if (!canEdit || !editingHistory) return;
        setSavingHistoryEdit(true);
        try {
            const response = await apiFetch(
                `/api/details/${activeEmployee.employee_id}/grade-history/${editingHistory.history_id}`,
                {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        from_grade: editingHistory.from_grade || null,
                        to_grade: editingHistory.to_grade,
                        functional_group: editingHistory.functional_group || null,
                        movement_type: editingHistory.movement_type || null,
                        promotion_date: editingHistory.promotion_date || null,
                        settlement_date: editingHistory.settlement_date || null,
                        decision_number: editingHistory.decision_number || null,
                        decision_date: editingHistory.decision_date || null,
                        notes: editingHistory.notes || null
                    })
                }
            );
            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                alert(result.message || 'فشل تعديل سجل الترقية');
                return;
            }
            setEditingHistory(null);
            alert('تم تعديل سجل الترقية بنجاح');
            await Promise.all([fetchRecords(), loadGradeArchiveDocuments()]);
        } catch (error) {
            console.error('Failed to update grade history record:', error);
            alert(`فشل تعديل السجل: ${error.message}`);
        } finally {
            setSavingHistoryEdit(false);
        }
    };

    const handleDeleteHistory = async (historyId) => {
        if (!window.confirm('سيتم حذف سجل حركة الدرجة وملفات الأرشيف المرتبطة به نهائيًا. هل تريد المتابعة؟')) return;
        setDeletingHistoryId(historyId);
        try {
            const response = await apiFetch(
                `/api/details/${activeEmployee.employee_id}/grade-history/${historyId}`,
                { method: 'DELETE' }
            );
            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                alert(result.message || 'فشل حذف سجل حركة الدرجة');
                return;
            }
            alert(result.cleanupPending
                ? 'تم حذف السجل والأرشيف، لكن تعذر تنظيف بعض الملفات؛ يرجى مراجعة مسؤول النظام.'
                : 'تم حذف السجل وملفات الأرشيف المرتبطة به.');
            await Promise.all([fetchRecords(), loadGradeArchiveDocuments()]);
        } catch (error) {
            console.error('Failed to delete grade history record:', error);
            alert(`فشل حذف السجل: ${error.message}`);
        } finally {
            setDeletingHistoryId(null);
        }
    };

    const functionalGroupMismatch = gradeData.functional_group && functionalGroupCanonical
        && gradeData.functional_group !== functionalGroupCanonical;
    const functionalGroupForCalculation = gradeData.functional_group
        || functionalGroupCanonical
        || gradeHistory.find((record) => record.functional_group)?.functional_group;
    const previousGrades = getPreviousGrades(functionalGroupForCalculation, gradeData.current_grade);
    const firstGradeHistoryId = gradeHistory.reduce((firstId, record) => (
        firstId === null || Number(record.history_id) < Number(firstId) ? record.history_id : firstId
    ), null);
    const preview = calculatePreview({
        functional_group: functionalGroupForCalculation,
        current_grade: promotionFormValues.current_grade,
        startDate: promotionFormValues.promotion_date || gradeData.appointed_grade_date
    });
    const summaryEligibility = calculatePreview({
        functional_group: functionalGroupForCalculation,
        current_grade: gradeData.current_grade,
        startDate: gradeData.promotion_date || gradeData.appointed_grade_date
    });

    if (!activeEmployee) return <div className={styles.container}><p>برجاء اختيار موظف أولاً.</p></div>;

    return (
        <div className={styles.container}>
            <EmployeeHeader />
            <div className={styles.layout}>
                {functionalGroupMismatch && (
                    <div className={styles.mismatchBanner}>
                        تحذير: المجموعة الوظيفية المسجلة ("{gradeData.functional_group}") تختلف عن المجموعة الوظيفية المعتمدة في بيانات الموظف ("{functionalGroupCanonical}"). الحفظ مسموح به مع مراجعة شؤون العاملين.
                    </div>
                )}
                <Card title="بيانات الدرجة الوظيفية المستديمة">
                    <form onSubmit={(e) => handleSave(e, PERMANENT_GRADE_FIELDS)} className={styles.grid}>
                        <FormField disabled={!canEdit} label="المجموعة الوظيفية" type="select" options={FUNCTIONAL_GROUPS} value={gradeData.functional_group} onChange={(e) => setGradeData({ ...gradeData, functional_group: e.target.value })} />
                        <FormField disabled={!canEdit} label="المجموعة النوعية" type="select" options={qualitativeOptions} value={gradeData.qualitative_group} onChange={(e) => setGradeData({ ...gradeData, qualitative_group: e.target.value })} />
                        <FormField disabled={!canEdit} label="الدرجة المعين عليها" type="select" options={GRADE_OPTIONS} value={gradeData.appointed_grade} onChange={(e) => setGradeData({ ...gradeData, appointed_grade: e.target.value })} />
                        <FormField readOnly label="تاريخ أقدمية التعيين" type="date" value={workStartDate} />
                        <div className={styles.formActions}>
                            {canEdit && (
                                <Button type="submit" variant="primary" size="md" disabled={saving}>
                                    {saving ? 'جاري الحفظ...' : 'حفظ البيانات'}
                                </Button>
                            )}
                            {!canEdit && <p className={styles.readonlyNote}>وضع العرض فقط: لا تملك صلاحية تعديل هذه البيانات.</p>}
                        </div>
                    </form>
                </Card>

                <Card title="تسجيل الدرجة الجديدة عند الترقية">
                    <form onSubmit={(e) => handleSave(e, PROMOTION_GRADE_FIELDS)} className={styles.grid}>
                        <FormField disabled={!canEdit} label="الدرجة الحالية" type="select" options={GRADE_OPTIONS} value={promotionFormValues.current_grade} onChange={(e) => setPromotionFormData({ ...promotionFormValues, current_grade: e.target.value })} />
                        <FormField disabled={!canEdit} label="تاريخ الترقية" type="date" value={promotionFormValues.promotion_date} onChange={(e) => setPromotionFormData({ ...promotionFormValues, promotion_date: e.target.value })} />
                        <FormField disabled={!canEdit} label="تاريخ التسوية (إن وجدت)" type="date" value={promotionFormValues.settlement_date} onChange={(e) => setPromotionFormData({ ...promotionFormValues, settlement_date: e.target.value })} />
                        <FormField disabled={!canEdit} label="نوع الحركة" type="select" options={MOVEMENT_TYPES} value={promotionFormValues.movement_type} onChange={(e) => setPromotionFormData({ ...promotionFormValues, movement_type: e.target.value })} />
                        <FormField disabled={!canEdit} label="رقم القرار" type="text" value={promotionFormValues.decision_number} onChange={(e) => setPromotionFormData({ ...promotionFormValues, decision_number: e.target.value })} />
                        <FormField disabled={!canEdit} label="تاريخ قرار الترقية/التسوية" type="date" value={promotionFormValues.decision_date} onChange={(e) => setPromotionFormData({ ...promotionFormValues, decision_date: e.target.value })} />
                        <FormField disabled={!canEdit} label="ملاحظات" type="textarea" value={promotionFormValues.notes} onChange={(e) => setPromotionFormData({ ...promotionFormValues, notes: e.target.value })} />

                        <div className={styles.previewCard}>
                            <h3>معاينة قبل الحفظ (استشارية)</h3>
                            {preview ? (
                                <div className={styles.previewDetail}>
                                    <div className={styles.previewRow}>
                                        <span className={styles.previewLabel}>الدرجة التالية المتوقعة:</span>
                                        <span className={styles.previewValue}>
                                            {preview.topOfLadder ? TOP_OF_LADDER : (preview.next_grade || '---')}
                                        </span>
                                    </div>
                                    <div className={styles.previewRow}>
                                        <span className={styles.previewLabel}>تاريخ استحقاق الترقية القادمة:</span>
                                        <span className={styles.previewValue}>
                                            {preview.estimated_eligibility_date || '---'}
                                        </span>
                                    </div>
                                    <div className={styles.previewRow}>
                                        <span className={styles.previewLabel}>حالة البيانات:</span>
                                        <span className={styles.previewValue}>{preview.status}</span>
                                    </div>
                                    {preview.topOfLadder && (
                                        <div className={styles.previewRow}>
                                            <span className={styles.previewLabel}>ملاحظة:</span>
                                            <span className={`${styles.previewValue} ${preview.topOfLadder ? styles.topOfLadder : ''}`}>{TOP_OF_LADDER}</span>
                                        </div>
                                    )}
                                </div>
                            ) : <p className={styles.previewEmpty}>أدخل الدرجة الحالية وتاريخ الترقية لعرض المعاينة.</p>}
                        </div>

                        <div className={styles.formActions}>
                            {canEdit && (
                                <Button type="submit" variant="primary" size="md" disabled={saving}>
                                    {saving ? 'جاري الحفظ...' : 'حفظ البيانات'}
                                </Button>
                            )}
                            {!canEdit && <p className={styles.readonlyNote}>وضع العرض فقط: لا تملك صلاحية تعديل هذه البيانات.</p>}
                        </div>
                    </form>
                </Card>

                {editingHistory && (
                    <div ref={historyEditAnchorRef}>
                        <Card title={`تعديل سجل الترقية رقم ${editingHistory.history_id}`}>
                            <form onSubmit={handleSaveHistoryEdit} className={styles.grid}>
                                <FormField disabled={savingHistoryEdit} label="من الدرجة" type="select" options={GRADE_OPTIONS} value={editingHistory.from_grade} onChange={(e) => setEditingHistory({ ...editingHistory, from_grade: e.target.value })} required />
                                <FormField disabled={savingHistoryEdit} label="إلى الدرجة" type="select" options={GRADE_OPTIONS} value={editingHistory.to_grade} onChange={(e) => setEditingHistory({ ...editingHistory, to_grade: e.target.value })} required />
                                <FormField disabled={savingHistoryEdit} label="المجموعة الوظيفية" type="select" options={FUNCTIONAL_GROUPS} value={editingHistory.functional_group} onChange={(e) => setEditingHistory({ ...editingHistory, functional_group: e.target.value })} />
                                <FormField disabled={savingHistoryEdit} label="نوع الحركة" type="select" options={MOVEMENT_TYPES} value={editingHistory.movement_type} onChange={(e) => setEditingHistory({ ...editingHistory, movement_type: e.target.value })} />
                                <FormField disabled={savingHistoryEdit} label="تاريخ الترقية" type="date" value={editingHistory.promotion_date} onChange={(e) => setEditingHistory({ ...editingHistory, promotion_date: e.target.value })} />
                                <FormField disabled={savingHistoryEdit} label="تاريخ التسوية" type="date" value={editingHistory.settlement_date} onChange={(e) => setEditingHistory({ ...editingHistory, settlement_date: e.target.value })} />
                                <FormField disabled={savingHistoryEdit} label="رقم القرار" type="text" value={editingHistory.decision_number} onChange={(e) => setEditingHistory({ ...editingHistory, decision_number: e.target.value })} />
                                <FormField disabled={savingHistoryEdit} label="تاريخ القرار" type="date" value={editingHistory.decision_date} onChange={(e) => setEditingHistory({ ...editingHistory, decision_date: e.target.value })} />
                                <FormField disabled={savingHistoryEdit} label="ملاحظات" type="textarea" value={editingHistory.notes} onChange={(e) => setEditingHistory({ ...editingHistory, notes: e.target.value })} />
                                <div className={styles.formActions}>
                                    <Button type="submit" variant="primary" size="md" disabled={savingHistoryEdit}>
                                        {savingHistoryEdit ? 'جاري الحفظ...' : 'حفظ التعديل'}
                                    </Button>
                                    <Button type="button" variant="secondary" size="md" disabled={savingHistoryEdit} onClick={() => setEditingHistory(null)}>
                                        إلغاء
                                    </Button>
                                </div>
                            </form>
                        </Card>
                    </div>
                )}

                <Card title="سجل التدرج الوظيفي بالتواريخ">
                    <div className={styles.historyTableWrapper}>
                        <table className={styles.historyTable}>
                            <thead>
                                <tr>
                                    <th>معرّف السجل</th>
                                    <th>التاريخ</th>
                                    <th>من الدرجة</th>
                                    <th>إلى الدرجة</th>
                                    <th>المجموعة الوظيفية</th>
                                    <th>نوع الحركة</th>
                                    <th>رقم القرار</th>
                                    <th>تاريخ القرار</th>
                                    <th>ملاحظات</th>
                                    <th>حالة الأرشفة</th>
                                    {showActions && <th>الإجراءات</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {gradeHistory.length > 0 ? gradeHistory.map((h) => {
                                    const archiveCategoryCode = GRADE_HISTORY_ARCHIVE_CATEGORIES[h.movement_type];
                                    const archiveDocument = archiveCategoryCode
                                        ? getGradeArchiveDocument(h, archiveCategoryCode)
                                        : null;
                                    const canModifyDocument = archiveDocument && canModifyArchiveDocument(archiveDocument);
                                    const archiveStatusColor = archiveDocument
                                        ? ({
                                            draft: '#92400e',
                                            'pending-review': '#1d4ed8',
                                            rejected: '#b91c1c',
                                            approved: '#166534',
                                            archived: '#3730a3',
                                            deleted: '#475569'
                                        }[archiveDocument.status] || '#64748b')
                                        : null;
                                    const archiveStatusLabel = archiveDocument
                                        ? ({
                                            draft: 'مسودة',
                                            'pending-review': 'قيد المراجعة',
                                            rejected: 'مرفوض',
                                            approved: 'معتمد',
                                            archived: 'مؤرشف',
                                            deleted: 'محذوف'
                                        }[archiveDocument.status] || archiveDocument.status)
                                        : null;

                                    return (
                                        <tr key={h.history_id}>
                                            <td>{h.history_id}</td>
                                            <td>{formatDateDisplay(h.promotion_date || h.settlement_date || h.decision_date)}</td>
                                            <td>
                                                {h.history_id === firstGradeHistoryId
                                                    ? (gradeData.appointed_grade || h.from_grade || '---')
                                                    : (h.from_grade || '---')}
                                            </td>
                                            <td>{h.to_grade || '---'}</td>
                                            <td>{h.functional_group || '---'}</td>
                                            <td>{h.movement_type || '---'}</td>
                                            <td>{h.decision_number || '---'}</td>
                                            <td>{formatDateDisplay(h.decision_date)}</td>
                                            <td>{h.notes || '---'}</td>
                                            <td>
                                                {!canArchive || !archiveCategoryCode ? (
                                                    '—'
                                                ) : archiveStatusLoading ? (
                                                    'جاري التحميل...'
                                                ) : archiveStatusError ? (
                                                    <span style={{ color: 'var(--danger)' }}>{archiveStatusError}</span>
                                                ) : archiveDocument ? (
                                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem' }}>
                                                        <span style={{ color: archiveStatusColor, background: '#f1f5f9', borderRadius: '999px', padding: '0.25rem 0.65rem', fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                                            {archiveStatusLabel}
                                                        </span>
                                                        <small style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                                            رقم الأرشيف: {archiveDocument.archive_number || `GRADEHIST-${h.history_id}`}
                                                        </small>
                                                    </div>
                                                ) : (
                                                    <span style={{ color: 'var(--text-muted)' }}>لا يوجد مستند مرفوع</span>
                                                )}
                                            </td>
                                            {showActions && (
                                                <td>
                                                    <div style={{ display: 'flex', gap: '0.375rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                                                        {canEdit && (
                                                            <>
                                                                <Button
                                                                    type="button"
                                                                    variant="secondary"
                                                                    size="sm"
                                                                    onClick={() => handleEditHistory(h)}
                                                                    disabled={savingHistoryEdit}
                                                                >
                                                                    تعديل
                                                                </Button>
                                                                <Button
                                                                    type="button"
                                                                    variant="danger"
                                                                    size="sm"
                                                                    onClick={() => handleDeleteHistory(h.history_id)}
                                                                    disabled={deletingHistoryId === h.history_id}
                                                                >
                                                                    {deletingHistoryId === h.history_id ? 'جاري الحذف...' : 'حذف'}
                                                                </Button>
                                                            </>
                                                        )}
                                                        {canArchive && archiveCategoryCode && !archiveStatusLoading && !archiveStatusError && !archiveDocument && (
                                                            <Button
                                                                type="button"
                                                                variant="primary"
                                                                size="sm"
                                                                onClick={() => setArchiveModal({ record: h, categoryCode: archiveCategoryCode, document: null, mode: 'create' })}
                                                            >
                                                                أرشفة الحركة
                                                            </Button>
                                                        )}
                                                        {canArchive && canModifyDocument && (
                                                            <>
                                                                <Button
                                                                    type="button"
                                                                    variant="primary"
                                                                    size="sm"
                                                                    onClick={() => setArchiveModal({ record: h, categoryCode: archiveCategoryCode, document: archiveDocument, mode: 'append' })}
                                                                >
                                                                    رفع ملف آخر
                                                                </Button>
                                                                <Button
                                                                    type="button"
                                                                    variant="secondary"
                                                                    size="sm"
                                                                    onClick={() => setArchiveModal({ record: h, categoryCode: archiveCategoryCode, document: archiveDocument, mode: 'edit' })}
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
                                            )}
                                        </tr>
                                    );
                                }) : <tr><td colSpan={showActions ? 11 : 10}>لا يوجد سجلات تدرج وظيفي</td></tr>}
                            </tbody>
                        </table>
                    </div>
                </Card>

                <Card title="ملخص التدريج الوظيفي">
                    <div className={styles.summaryGrid}>
                        <div className={styles.summaryItem}>
                            <span className={styles.summaryLabel}>الدرجة المعين عليها:</span>
                            <span className={styles.summaryValue}>{gradeData.appointed_grade || '---'}</span>
                        </div>
                        <div className={styles.summaryItem}>
                            <span className={styles.summaryLabel}>تاريخ التعيين:</span>
                            <span className={styles.summaryValue}>{formatDateDisplay(gradeData.appointed_grade_date)}</span>
                        </div>
                        <div className={styles.summaryItem}>
                            <span className={styles.summaryLabel}>تاريخ التسوية:</span>
                            <span className={styles.summaryValue}>{formatDateDisplay(gradeData.settlement_date)}</span>
                        </div>
                        <div className={styles.summaryItem}>
                            <span className={styles.summaryLabel}>الدرجة قبل السابقة:</span>
                            <span className={styles.summaryValue}>{previousGrades.previous_previous_grade || gradeData.previous_previous_grade || '---'}</span>
                        </div>
                        <div className={styles.summaryItem}>
                            <span className={styles.summaryLabel}>الدرجة السابقة:</span>
                            <span className={styles.summaryValue}>{previousGrades.previous_grade || gradeData.previous_grade || '---'}</span>
                        </div>
                        <div className={styles.summaryItem}>
                            <span className={styles.summaryLabel}>الدرجة الحالية:</span>
                            <span className={styles.summaryValue}>{gradeData.current_grade || '---'}</span>
                        </div>
                        <div className={styles.summaryItem}>
                            <span className={styles.summaryLabel}>تاريخ الترقية:</span>
                            <span className={styles.summaryValue}>{formatDateDisplay(gradeData.promotion_date)}</span>
                        </div>
                        <div className={styles.summaryItem}>
                            <span className={styles.summaryLabel}>تاريخ استحقاق الترقية القادمة:</span>
                            <span className={styles.summaryValue}>
                                {summaryEligibility?.next_grade ? summaryEligibility.estimated_eligibility_date : '---'}
                            </span>
                        </div>
                        <div className={styles.summaryItem}>
                            <span className={styles.summaryLabel}>حالة الاستحقاق:</span>
                            <span className={styles.summaryValue}>{summaryEligibility?.status || eligibility?.status || '---'}</span>
                        </div>
                    </div>
                </Card>
            </div>

            {archiveModal && (
                <ArchivePanel
                    key={`${archiveModal.mode}-${archiveModal.document?.document_id || archiveModal.record.history_id}`}
                    open
                    compactUpload
                    compactMode={archiveModal.mode}
                    existingDocument={archiveModal.document}
                    sourceModule="grade-history"
                    categoryCode={archiveModal.categoryCode}
                    sourceRecordId={archiveModal.record.history_id}
                    loadOnMount={false}
                    onUploaded={loadGradeArchiveDocuments}
                    onClose={() => setArchiveModal(null)}
                />
            )}
        </div>
    );
}
