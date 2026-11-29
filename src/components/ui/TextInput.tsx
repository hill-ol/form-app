'use client'

interface Props {
    type: string
    placeholder: string
    value: string
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
    required?: boolean
    minLength?: number
}

export default function TextInput({ type, placeholder, value, onChange, required, minLength }: Props) {
    return (
        <input
            type={type}
            required={required}
            minLength={minLength}
            placeholder={placeholder}
            value={value}
            onChange={onChange}
            className="w-full px-4 py-3 rounded-2xl text-sm"
            style={{ border: '1px solid var(--border)', background: '#fff' }}
        />
    )
}
