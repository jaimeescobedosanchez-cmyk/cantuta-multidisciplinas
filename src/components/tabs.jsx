import * as React from 'react'

const TabsContext = React.createContext()

function Tabs({ value, onValueChange, className = '', children }) {
  return (
    <TabsContext.Provider value={{ value, onValueChange }}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  )
}

function TabsList({ className = '', children }) {
  return <div className={className}>{children}</div>
}

function TabsTrigger({ value, className = '', children }) {
  const ctx = React.useContext(TabsContext)
  const active = ctx?.value === value
  return (
    <button
      type="button"
      onClick={() => ctx?.onValueChange?.(value)}
      className={`${className} ${active ? 'bg-blue-600 text-white' : ''}`}
    >
      {children}
    </button>
  )
}

function TabsContent({ value, className = '', children }) {
  const ctx = React.useContext(TabsContext)
  if (ctx?.value !== value) return null
  return <div className={className}>{children}</div>
}

export { Tabs, TabsList, TabsTrigger, TabsContent }