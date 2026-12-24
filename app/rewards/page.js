"use client";
import { useState, useEffect } from 'react';
import { useEmployee } from '@/context/EmployeeContext';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/utils/api';
import EmployeeHeader from '@/components/EmployeeHeader';
import Card from '@/components/Card';
import FormField from '@/components/FormField';
import styles from './page.module.css';

const REWARDS_API = 'http://localhost:5001/api/details';
const emptyRewardForm = { reward_type: '', reward_date: '', notes: '' };
const emptyPenaltyForm = { penalty_number: '', penalty_type: '', penalty: '', reason: '', penalty_date: '' };

export default function RewardsPage() {
    const { activeEmployee } = useEmployee();
    const { hasRole } = useAuth();
    const [rewardRecords, setRewardRecords] = useState([]);
    const [penaltyRecords, setPenaltyRecords] = useState([]);
    const [rewardTypes, setRewardTypes] = useState([]);
    const [penaltyTypes, setPenaltyTypes] = useState([]);
    const [loading, setLoading] = useState(false);
    const [submittingReward, setSubmittingReward] = useState(false);
    const [submittingPenalty, setSubmittingPenalty] = useState(false);
    const [rewardForm, setRewardForm] = useState(emptyRewardForm);
    const [penaltyForm, setPenaltyForm] = useState(emptyPenaltyForm);

    const canEdit = hasRole(['ADMIN', 'MANAGER']);
    const canDelete = hasRole(['ADMIN']);

    const isFutureDate = (value) => {
        if (!value) return false;
        const d = new Date(value);
        if (isNaN(d.getTime())) return true;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return d > today;
    };

    const fetchRewardTypes = async () => {
        try {
            const res = await apiFetch('http://localhost:5001/api/reference-data/values?category=reward_type');
            const data = await res.json();
            const values = Array.isArray(data) ? data : (data.values || []);
            setRewardTypes(
                values
                    .filter(v => v.is_active === 1 || v.is_active === true || v.is_active === undefined)
                    .map(v => ({ value: v.value, label: v.value }))
            );
        } catch (error) { console.error('Fetch reward types failed:', error); }
    };

    const fetchRewards = async () => {
        if (!activeEmployee) return;
        setLoading(true);
        try {
            const res = await apiFetch(`${REWARDS_API}/${activeEmployee.employee_id}/rewards`);
            const data = await res.json();
            setRewardRecords(Array.isArray(data) ? data : []);
        } catch (error) { console.error('Fetch rewards failed:', error); }
        finally { setLoading(false); }
    };

    const fetchPenaltyTypes = async () => {
        try {
            const res = await apiFetch('http://localhost:5001/api/reference-data/values?category=penalty_type');
            const data = await res.json();
            const values = Array.isArray(data) ? data : (data.values || []);
            setPenaltyTypes(
                values
                    .filter(v => v.is_active === 1 || v.is_active === true || v.is_active === undefined)
                    .map(v => ({ value: v.value, label: v.value }))
            );
        } catch (error) { console.error('Fetch penalty types failed:', error); }
    };

    const fetchPenalties = async () => {
        if (!activeEmployee) return;
        setLoading(true);
        try {
            const res = await apiFetch(`${REWARDS_API}/${activeEmployee.employee_id}/penalties`);
            const data = await res.json();
            setPenaltyRecords(Array.isArray(data) ? data : []);
        } catch (error) { console.error('Fetch penalties failed:', error); }
        finally { setLoading(false); }
    };

    useEffect(() => {
        setRewardForm(emptyRewardForm);
        setPenaltyForm(emptyPenaltyForm);
        setSubmittingReward(false);
        setSubmittingPenalty(false);
        if (activeEmployee) {
            fetchRewards();
            fetchPenalties();
            fetchPenaltyTypes();
        }
    }, [activeEmployee]);

    useEffect(() => { fetchRewardTypes(); }, []);

    const handleAddReward = async (e) => {
        e.preventDefault();
        if (!canEdit) return;
        if (!rewardForm.reward_type) { alert('خطأ: نوع المكافأة مطلوب'); return; }
        if (!rewardForm.reward_date) { alert('خطأ: التاريخ مطلوب'); return; }
        if (isFutureDate(rewardForm.reward_date)) { alert('خطأ: التاريخ لا يمكن أن يكون في المستقبل'); return; }

        setSubmittingReward(true);
        try {
            await apiFetch(`${REWARDS_API}/${activeEmployee.employee_id}/rewards`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(rewardForm)
            });
            setRewardForm(emptyRewardForm);
            alert('تم إضافة المكافأة بنجاح!');
            fetchRewards();
        } catch (error) { console.error('Add reward failed:', error); }
        finally { setSubmittingReward(false); }
    };

    const handleAddPenalty = async (e) => {
        e.preventDefault();
        if (!canEdit) return;
        if (!penaltyForm.penalty) { alert('خطأ: الجزاء الموقع مطلوب'); return; }
        if (!penaltyForm.penalty_number) { alert('خطأ: رقم الجزاء مطلوب'); return; }
        if (!penaltyForm.penalty_type) { alert('خطأ: نوع الجزاء مطلوب'); return; }
        if (!penaltyForm.reason) { alert('خطأ: سبب الجزاء مطلوب'); return; }
        if (!penaltyForm.penalty_date) { alert('خطأ: تاريخ الصادر مطلوب'); return; }
        if (isFutureDate(penaltyForm.penalty_date)) { alert('خطأ: التاريخ لا يمكن أن يكون في المستقبل'); return; }

        setSubmittingPenalty(true);
        try {
            await apiFetch(`${REWARDS_API}/${activeEmployee.employee_id}/penalties`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(penaltyForm)
            });
            setPenaltyForm(emptyPenaltyForm);
            alert('تم إضافة الجزاء بنجاح!');
            fetchPenalties();
        } catch (error) { console.error('Add penalty failed:', error); }
        finally { setSubmittingPenalty(false); }
    };

    const handleDeleteReward = async (id) => {
        if (!canDelete) return;
        if (!confirm('هل أنت متأكد من حذف هذا السجل؟')) return;
        try {
            await apiFetch(`${REWARDS_API}/${activeEmployee.employee_id}/rewards/${id}`, { method: 'DELETE' });
            fetchRewards();
        } catch (error) { console.error('Delete reward failed:', error); }
    };

    const handleDeletePenalty = async (id) => {
        if (!canDelete) return;
        if (!confirm('هل أنت متأكد من حذف هذا السجل؟')) return;
        try {
            await apiFetch(`${REWARDS_API}/${activeEmployee.employee_id}/penalties/${id}`, { method: 'DELETE' });
            fetchPenalties();
        } catch (error) { console.error('Delete penalty failed:', error); }
    };

    if (!activeEmployee) return <div className={styles.container}><p>برجاء اختيار موظف أولاً.</p></div>;

    return (
        <div className={styles.container}>
            <EmployeeHeader />

            <Card title="المكافآت">
                <form onSubmit={handleAddReward} className={styles.formGrid}>
                    <FormField
                        disabled={!canEdit}
                        label="نوع المكافأة"
                        type="select"
                        options={rewardTypes}
                        value={rewardForm.reward_type}
                        onChange={(e) => setRewardForm({ ...rewardForm, reward_type: e.target.value })}
                        required
                    />
                    <FormField
                        disabled={!canEdit}
                        label="التاريخ"
                        type="date"
                        value={rewardForm.reward_date}
                        onChange={(e) => setRewardForm({ ...rewardForm, reward_date: e.target.value })}
                        required
                    />
                    <FormField
                        disabled={!canEdit}
                        label="ملاحظات"
                        type="textarea"
                        value={rewardForm.notes}
                        onChange={(e) => setRewardForm({ ...rewardForm, notes: e.target.value })}
                    />
                    {canEdit ? (
                        <button type="submit" className={styles.saveBtn} disabled={submittingReward}>
                            {submittingReward ? 'جاري الإضافة...' : 'إضافة مكافأة'}
                        </button>
                    ) : (
                        <p className={styles.readonlyNote}>وضع العرض فقط</p>
                    )}
                </form>

                {loading ? <p>جاري التحميل...</p> : (
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th>النوع</th>
                                <th>التاريخ</th>
                                <th>الملاحظات</th>
                                {canDelete && <th>الإجراءات</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {rewardRecords.length > 0 ? rewardRecords.map(rec => (
                                <tr key={rec.reward_id}>
                                    <td>{rec.reward_type}</td>
                                    <td>{new Date(rec.reward_date).toLocaleDateString('ar-EG')}</td>
                                    <td>{rec.notes || '-'}</td>
                                    {canDelete && (
                                        <td>
                                            <button onClick={() => handleDeleteReward(rec.reward_id)} className={styles.delBtn}>حذف</button>
                                        </td>
                                    )}
                                </tr>
                            )) : (
                                <tr><td colSpan={canDelete ? "4" : "3"} className={styles.noData}>لا يوجد سجلات</td></tr>
                            )}
                        </tbody>
                    </table>
                )}
            </Card>

            <Card title="الجزاءات">
                <form onSubmit={handleAddPenalty} className={styles.formGrid}>
                    <FormField
                        disabled={!canEdit}
                        label="الجزاء الموقع"
                        type="text"
                        value={penaltyForm.penalty}
                        onChange={(e) => setPenaltyForm({ ...penaltyForm, penalty: e.target.value })}
                        required
                    />
                    <FormField
                        disabled={!canEdit}
                        label="رقم الجزاء"
                        type="text"
                        value={penaltyForm.penalty_number}
                        onChange={(e) => setPenaltyForm({ ...penaltyForm, penalty_number: e.target.value })}
                        required
                    />
                    <FormField
                        disabled={!canEdit}
                        label="نوع الجزاء"
                        type="select"
                        options={penaltyTypes}
                        value={penaltyForm.penalty_type}
                        onChange={(e) => setPenaltyForm({ ...penaltyForm, penalty_type: e.target.value })}
                        required
                    />
                    <FormField
                        disabled={!canEdit}
                        label="سبب الجزاء"
                        type="textarea"
                        value={penaltyForm.reason}
                        onChange={(e) => setPenaltyForm({ ...penaltyForm, reason: e.target.value })}
                        required
                    />
                    <FormField
                        disabled={!canEdit}
                        label="تاريخ الصادر"
                        type="date"
                        value={penaltyForm.penalty_date}
                        onChange={(e) => setPenaltyForm({ ...penaltyForm, penalty_date: e.target.value })}
                        required
                    />
                    {canEdit ? (
                        <button type="submit" className={styles.saveBtn} disabled={submittingPenalty}>
                            {submittingPenalty ? 'جاري الإضافة...' : 'إضافة جزاء'}
                        </button>
                    ) : (
                        <p className={styles.readonlyNote}>وضع العرض فقط</p>
                    )}
                </form>

                {loading ? <p>جاري التحميل...</p> : (
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th>رقم الجزاء</th>
                                <th>نوع الجزاء</th>
                                <th>الجزاء</th>
                                <th>السبب</th>
                                <th>التاريخ</th>
                                {canDelete && <th>الإجراءات</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {penaltyRecords.length > 0 ? penaltyRecords.map(rec => (
                                <tr key={rec.penalty_id}>
                                    <td>{rec.penalty_number || '-'}</td>
                                    <td>{rec.penalty_type || '-'}</td>
                                    <td>{rec.penalty}</td>
                                    <td>{rec.reason}</td>
                                    <td>{new Date(rec.penalty_date).toLocaleDateString('ar-EG')}</td>
                                    {canDelete && (
                                        <td>
                                            <button onClick={() => handleDeletePenalty(rec.penalty_id)} className={styles.delBtn}>حذف</button>
                                        </td>
                                    )}
                                </tr>
                            )) : (
                                <tr><td colSpan={canDelete ? "6" : "5"} className={styles.noData}>لا يوجد سجلات</td></tr>
                            )}
                        </tbody>
                    </table>
                )}
            </Card>
        </div>
    );
}
