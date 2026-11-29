'use client'

interface Props {
    children: React.ReactNode
    onClick?: () => void
    type?: 'button' | 'submit'
    disabled?: boolean
    loading?: boolean
}

export default function PrimaryButton({ children, onClick, type = 'button', disabled, loading }: Props) {
    const isDisabled = disabled || loading
    return (
        <button
            type={type}
            onClick={onClick}
            disabled={isDisabled}
            className="w-full py-3.5 rounded-full font-black uppercase tracking-widest text-xs transition-all active:scale-95"
            style={{
                background: 'var(--pink)', color: '#fff', border: 'none',
                cursor: isDisabled ? 'default' : 'pointer', opacity: isDisabled ? 0.6 : 1,
            }}>
            {children}
        </button>
    )
}
