"use client";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import styles from './Sidebar.module.css';

const Sidebar = ({ isCollapsed, setIsCollapsed }) => {
    const pathname = usePathname();
    const { hasRole } = useAuth();
    const canManageUsers = hasRole(['ADMIN', 'MANAGER', 'SYSTEM_SUPERVISOR']);
    const canViewActivityLog = hasRole(['ADMIN', 'MANAGER']);
    const canArchive = hasRole(['ARCHIVER', 'MANAGER', 'ADMIN']);
    const canManageBackup = hasRole(['ADMIN']);

    const menuItems = [
        { name: 'المعلومات الأساسية', path: '/', icon: '👤' },
        { name: 'بيانات الوظيفة', path: '/job-details', icon: '💼' },
        { name: 'التعيينات والتأمينات', path: '/appointments', icon: '📝' },
        { name: 'الحالة الوظيفية', path: '/transfers', icon: '↔️' },
        { name: 'الدرجات الوظيفية', path: '/grades', icon: '⭐' },
        { name: 'المؤهلات العلمية', path: '/qualifications', icon: '🎓' },
        { name: 'تقييم الأداء', path: '/performance', icon: '📈' },
        { name: 'المكافآت والجزاءات', path: '/rewards', icon: '🏆' },
        { name: 'إقرارات الذمة المالية', path: '/financial-declarations', icon: '💰' },
        { name: 'الإجازات', path: '/leaves', icon: '📅' },
        ...(canArchive ? [{ name: 'أرشفة', path: '/archive', icon: '🗄️' }] : []),
        { name: 'التقارير والإحصائيات', path: '/reports', icon: '📊' },
        ...(canManageUsers ? [{ name: 'البيانات المرجعية', path: '/reference-data', icon: '🗂️' }] : []),
        ...(canManageUsers ? [{ name: 'إدارة المستخدمين', path: '/users', icon: '🔐' }] : []),
        ...(canViewActivityLog ? [{ name: 'سجل الأنشطة', path: '/activity-log', icon: '🛡️' }] : []),
        ...(canManageBackup ? [{ name: 'النسخ الاحتياطي', path: '/backup', icon: '💾' }] : [])
    ];

    return (
        <aside className={`${styles.sidebar} ${isCollapsed ? styles.collapsed : ''} no-print`}>
            <div className={styles.logo}>
                {!isCollapsed && <h1>نظام الموظفين</h1>}
                <button
                    className={styles.toggleBtn}
                    onClick={() => setIsCollapsed(!isCollapsed)}
                >
                    {isCollapsed ? '☰' : '✕'}
                </button>
            </div>
            <nav className={styles.nav}>
                {menuItems.map((item) => (
                    <Link
                        key={item.path}
                        href={item.path}
                        className={`${styles.navItem} ${pathname === item.path ? styles.active : ''}`}
                        title={isCollapsed ? item.name : ''}
                    >
                        <span className={styles.icon}>{item.icon}</span>
                        {!isCollapsed && <span className={styles.name}>{item.name}</span>}
                    </Link>
                ))}
            </nav>
        </aside>
    );
};

export default Sidebar;
