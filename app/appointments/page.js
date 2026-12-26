"use client";
import { useState, useEffect } from 'react';
import { useEmployee } from '@/context/EmployeeContext';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/utils/api';
import EmployeeHeader from '@/components/EmployeeHeader';
import Card from '@/components/Card';
import FormField from '@/components/FormField';
import Button from '@/components/Button';
import ArchivePanel from '@/components/ArchivePanel';
import styles from './page.module.css';

export default function AppointmentsPage() {
    const { activeEmployee } = useEmployee();
    const { hasRole } = useAuth();
    const [formData, setFormData] = useState({
        appointment_decision: '', appointment_decision_date: '', work_start_date: '',
        management_join_date: '', insurance_card_number: '', insurance_number: '',
        military_status: '', military_from_year: '', military_to_year: '',
        military_certificate_evaluation: '', military_deferred_to_year: '',
        military_exemption_reason: ''
    });

    const formatDate = (dateStr) => {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return '';
        return d.toISOString().split('T')[0];
    };
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const canEdit = hasRole(['ADMIN', 'MANAGER']);

    useEffect(() => {
        if (activeEmployee) {
            setLoading(true);
            apiFetch(`http://localhost:5001/api/details/${activeEmployee.employee_id}/appointments`)
                .then(res => res.json())
                .then(data => {
                    if (data) {
                        setFormData({
                            ...data,
                            appointment_decision_date: formatDate(data.appointment_decision_date),
                            work_start_date: formatDate(data.work_start_date),
                            management_join_date: formatDate(data.management_join_date),
                            military_status: data.military_status || '',
                            military_from_year: data.military_from_year || '',
                            military_to_year: data.military_to_year || '',
                            military_certificate_evaluation: data.military_certificate_evaluation || '',
                            military_deferred_to_year: data.military_deferred_to_year || '',
                            military_exemption_reason: data.military_exemption_reason || ''
                        });
                    } else {
                        setFormData({
                            appointment_decision: '', appointment_decision_date: '', work_start_date: '',
                            management_join_date: '', insurance_card_number: '', insurance_number: '',
                            military_status: '', military_from_year: '', military_to_year: '',
                            military_certificate_evaluation: '', military_deferred_to_year: '',
                            military_exemption_reason: ''
                        });
                    }
                })
                .catch(err => console.error('Fetch failed:', err))
                .finally(() => setLoading(false));
        }
    }, [activeEmployee]);

    const handleSave = async () => {
        if (!canEdit) return;
        setSaving(true);
        try {
            const response = await apiFetch(`http://localhost:5001/api/details/${activeEmployee.employee_id}/appointments`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            if (!response.ok) throw new Error('فشل حفظ البيانات');
            alert('تم حفظ البيانات بنجاح!');
        } catch (error) { console.error('Save failed:', error); } finally { setSaving(false); }
    };

    const handleMilitaryStatusChange = (e) => {
        const militaryStatus = e.target.value;
        setFormData({
            ...formData,
            military_status: militaryStatus,
            military_from_year: militaryStatus === 'ادي الخدمة العسكرية' ? formData.military_from_year : '',
            military_to_year: militaryStatus === 'ادي الخدمة العسكرية' ? formData.military_to_year : '',
            military_certificate_evaluation: militaryStatus === 'ادي الخدمة العسكرية' ? formData.military_certificate_evaluation : '',
            military_deferred_to_year: militaryStatus === 'مؤجل' ? formData.military_deferred_to_year : '',
            military_exemption_reason: militaryStatus === 'معفي' ? formData.military_exemption_reason : ''
        });
    };

    if (!activeEmployee) return <div className={styles.container}><p>برجاء اختيار موظف أولاً.</p></div>;

    return (
        <div className={styles.container}>
            <EmployeeHeader />
            <Card title="بيانات التعيين والتأمينات" actions={
                canEdit ? (
                    <Button onClick={handleSave} variant="primary" size="md" disabled={saving}>
                        {saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                    </Button>
                ) : <span className={styles.readonlyNote}>وضع العرض فقط</span>
            }>
                {loading ? <p>جاري التحميل...</p> : (
                    <div className={styles.grid}>
                        <FormField disabled={!canEdit} label="القرار" value={formData.appointment_decision} onChange={(e) => setFormData({ ...formData, appointment_decision: e.target.value })} />
                        <FormField disabled={!canEdit} label="تاريخ القرار/التعيين" type="date" value={formData.appointment_decision_date} onChange={(e) => setFormData({ ...formData, appointment_decision_date: e.target.value })} />
                        <FormField disabled={!canEdit} label="تاريخ استلام العمل" type="date" value={formData.work_start_date} onChange={(e) => setFormData({ ...formData, work_start_date: e.target.value })} />
                        <FormField disabled={!canEdit} label="تاريخ الالتحاق بالإدارة" type="date" value={formData.management_join_date} onChange={(e) => setFormData({ ...formData, management_join_date: e.target.value })} />
                        <FormField disabled={!canEdit} label="رقم البطاقة التأمينية" value={formData.insurance_card_number} onChange={(e) => setFormData({ ...formData, insurance_card_number: e.target.value })} />
                        <FormField disabled={!canEdit} label="الرقم التأميني" value={formData.insurance_number} onChange={(e) => setFormData({ ...formData, insurance_number: e.target.value })} />
                    </div>
                )}
            </Card>
            <Card title="الموقف من التجنيد" actions={
                canEdit ? (
                    <Button onClick={handleSave} variant="primary" size="md" disabled={saving}>
                        {saving ? 'جاري الحفظ...' : 'حفظ'}
                    </Button>
                ) : <span className={styles.readonlyNote}>وضع العرض فقط</span>
            }>
                {loading ? <p>جاري التحميل...</p> : (
                    <div className={styles.grid}>
                        <FormField
                            disabled={!canEdit}
                            label="الموقف من التجنيد"
                            type="select"
                            value={formData.military_status}
                            onChange={handleMilitaryStatusChange}
                            options={[
                                { value: 'ادي الخدمة العسكرية', label: 'ادي الخدمة العسكرية' },
                                { value: 'مؤجل', label: 'مؤجل' },
                                { value: 'معفي', label: 'معفي' }
                            ]}
                        />
                        {formData.military_status === 'ادي الخدمة العسكرية' && (
                            <>
                                <FormField
                                    disabled={!canEdit}
                                    label="من سنة"
                                    type="number"
                                    value={formData.military_from_year}
                                    onChange={(e) => setFormData({ ...formData, military_from_year: e.target.value })}
                                />
                                <FormField
                                    disabled={!canEdit}
                                    label="إلى سنة"
                                    type="number"
                                    value={formData.military_to_year}
                                    onChange={(e) => setFormData({ ...formData, military_to_year: e.target.value })}
                                />
                                <FormField
                                    disabled={!canEdit}
                                    label="تقييم الشهادة"
                                    value={formData.military_certificate_evaluation}
                                    onChange={(e) => setFormData({ ...formData, military_certificate_evaluation: e.target.value })}
                                />
                            </>
                        )}
                        {formData.military_status === 'مؤجل' && (
                            <FormField
                                disabled={!canEdit}
                                label="إلى سنة"
                                type="number"
                                value={formData.military_deferred_to_year}
                                onChange={(e) => setFormData({ ...formData, military_deferred_to_year: e.target.value })}
                            />
                        )}
                        {formData.military_status === 'معفي' && (
                            <FormField
                                disabled={!canEdit}
                                label="سبب الاعفاء"
                                type="textarea"
                                value={formData.military_exemption_reason}
                                onChange={(e) => setFormData({ ...formData, military_exemption_reason: e.target.value })}
                            />
                        )}
                    </div>
                )}
            </Card>

        <ArchivePanel open sourceModule="appointments" categoryCode="appointment" loadOnMount={false} />
        </div>
    );
}
