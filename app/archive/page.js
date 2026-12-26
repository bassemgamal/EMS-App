"use client";
import { useEmployee } from '@/context/EmployeeContext';
import ArchivePanel from '@/components/ArchivePanel';
import EmployeeHeader from '@/components/EmployeeHeader';
import styles from './page.module.css';

export default function ArchivePage() {
    const { activeEmployee } = useEmployee();

    return (
        <div className={styles.container}>
            <EmployeeHeader />
            <div className={styles.wrapper}>
                <ArchivePanel open loadOnMount={true} />
            </div>
        </div>
    );
}
