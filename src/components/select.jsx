import * as React from 'react'

const SelectContext = React.createContext()

function Select({ value, onValueChange, children }) {
  return (
    <SelectContext.Provider value={{ value, onValueChange }}>
      <div>{children}</div>
    </SelectContext.Provider>
  )
}

function SelectTrigger({ className = '', children }) {
  return <div className={className}>{children}</div>
}

function SelectValue({ placeholder }) {
  const ctx = React.useContext(SelectContext)
  return <span>{ctx?.value || placeholder || ''}</span>
}

function SelectContent({ children }) {
  const ctx = React.useContext(SelectContext)
  return (
    <select
      className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
      value={ctx?.value || ''}
      onChange={(e) => ctx?.onValueChange?.(e.target.value)}
    >
      {children}
    </select>
  )
}

function SelectItem({ value, children }) {
  return <option value={value}>{children}</option>
}

export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue }