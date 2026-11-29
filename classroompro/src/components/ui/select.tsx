"use client"

import * as React from "react"
import { IconCheck as Check, IconChevronDown as ChevronDown, IconChevronUp as ChevronUp } from '@tabler/icons-react'
import { cn } from "../../lib/utils"

interface SelectContextValue {
  value?: string
  onValueChange?: (val: string) => void
  open: boolean
  setOpen: (open: boolean) => void
  labels: Map<string, React.ReactNode>
}

const SelectContext = React.createContext<SelectContextValue>({
  open: false,
  setOpen: () => {},
  labels: new Map(),
})

function collectSelectLabels(children: React.ReactNode, map: Map<string, React.ReactNode>) {
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return
    const props = child.props as { value?: string; children?: React.ReactNode }
    if (typeof props.value === "string" && child.type === SelectItem) {
      map.set(props.value, props.children)
    }
    if (props.children) {
      collectSelectLabels(props.children, map)
    }
  })
}

function Select({
  value,
  defaultValue,
  onValueChange,
  children,
}: {
  value?: string
  defaultValue?: string
  onValueChange?: (val: string) => void
  children: React.ReactNode
}) {
  const [internalVal, setInternalVal] = React.useState(defaultValue)
  const [open, setOpen] = React.useState(false)
  const containerRef = React.useRef<HTMLDivElement>(null)
  const currentValue = value !== undefined ? value : internalVal

  const labels = React.useMemo(() => {
    const map = new Map<string, React.ReactNode>()
    collectSelectLabels(children, map)
    return map
  }, [children])

  React.useEffect(() => {
    if (!open) return
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [open])

  const handleValueChange = (val: string) => {
    setInternalVal(val)
    onValueChange?.(val)
    setOpen(false)
  }

  return (
    <SelectContext.Provider value={{ value: currentValue, onValueChange: handleValueChange, open, setOpen, labels }}>
      <div ref={containerRef} className="relative">{children}</div>
    </SelectContext.Provider>
  )
}

function SelectGroup({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>
}

function SelectValue({ placeholder }: { placeholder?: string }) {
  const { value, labels } = React.useContext(SelectContext)
  const displayLabel = value !== undefined ? labels.get(value) ?? value : undefined
  return <span>{displayLabel || placeholder}</span>
}

const SelectTrigger = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement>
>(({ className, children, ...props }, ref) => {
  const { open, setOpen } = React.useContext(SelectContext)
  return (
    <button
      ref={ref}
      type="button"
      onClick={() => setOpen(!open)}
      className={cn(
        "flex h-10 w-full items-center justify-between rounded-md border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 ring-offset-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#146ef5] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 [&>span]:line-clamp-1",
        className
      )}
      {...props}
    >
      {children}
      <ChevronDown className="h-4 w-4 opacity-50" />
    </button>
  )
})
SelectTrigger.displayName = "SelectTrigger"

function SelectScrollUpButton({ className }: { className?: string }) {
  return (
    <div className={cn("flex cursor-default items-center justify-center py-1", className)}>
      <ChevronUp className="h-4 w-4" />
    </div>
  )
}

function SelectScrollDownButton({ className }: { className?: string }) {
  return (
    <div className={cn("flex cursor-default items-center justify-center py-1", className)}>
      <ChevronDown className="h-4 w-4" />
    </div>
  )
}

const SelectContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { position?: string }
>(({ className, children, ...props }, ref) => {
  const { open } = React.useContext(SelectContext)
  if (!open) return null
  return (
    <div
      ref={ref}
      className={cn(
        "absolute z-50 mt-1 max-h-96 min-w-[8rem] w-full overflow-auto rounded-md border bg-white text-gray-900 shadow-md p-1",
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
})
SelectContent.displayName = "SelectContent"

function SelectLabel({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("py-1.5 pl-8 pr-2 text-sm font-semibold", className)}>{children}</div>
}

const SelectItem = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { value: string }
>(({ className, children, value, ...props }, ref) => {
  const { value: selectedValue, onValueChange } = React.useContext(SelectContext)
  const isSelected = selectedValue === value
  return (
    <div
      ref={ref}
      onClick={() => onValueChange?.(value)}
      className={cn(
        "relative flex w-full cursor-pointer select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none hover:bg-gray-100",
        isSelected && "font-semibold text-[#146ef5]",
        className
      )}
      {...props}
    >
      <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
        {isSelected && <Check className="h-4 w-4" />}
      </span>
      <span>{children}</span>
    </div>
  )
})
SelectItem.displayName = "SelectItem"

function SelectSeparator({ className }: { className?: string }) {
  return <div className={cn("-mx-1 my-1 h-px bg-muted", className)} />
}

export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
  SelectScrollUpButton,
  SelectScrollDownButton,
}
