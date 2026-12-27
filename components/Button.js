"use client";
import styles from './Button.module.css';

const VARIANTS = {
  primary: styles.btnPrimary,
  danger: styles.btnDanger,
  success: styles.btnSuccess,
  accent: styles.btnAccent,
  secondary: styles.btnSecondary,
  ghost: styles.btnGhost,
  ghostDanger: styles.btnGhostDanger,
  outline: styles.btnOutline,
};

const SIZES = {
  sm: styles.btnSm,
  md: styles.btnMd,
  lg: styles.btnLg,
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  className,
  disabled,
  onClick,
  type = 'button',
  ...rest
}) {
  const classes = [
    styles.btnRoot,
    VARIANTS[variant],
    SIZES[size],
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled}
      onClick={onClick}
      {...rest}
    >
      {children}
    </button>
  );
}
