"use client"

import * as React from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

// コンテキスト定義
type AccordionContextType = {
  value?: string | string[];
  onValueChange: (value: string) => void;
  type: "single" | "multiple";
}

const AccordionContext = React.createContext<AccordionContextType | null>(null)
const AccordionItemContext = React.createContext<{ value: string } | null>(null)

const Accordion = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & {
    type?: "single" | "multiple";
    collapsible?: boolean;
    defaultValue?: string | string[];
    value?: string | string[];
    onValueChange?: (value: string | string[]) => void;
  }
>(({ className, type = "single", collapsible = false, defaultValue, value: controlledValue, onValueChange, ...props }, ref) => {
  // 内部状態管理（非制御モード用）
  const [uncontrolledValue, setUncontrolledValue] = React.useState<string | string[]>(
    defaultValue || (type === "multiple" ? [] : "")
  )
  
  const value = controlledValue !== undefined ? controlledValue : uncontrolledValue

  const handleValueChange = (itemValue: string) => {
    let newValue: string | string[]

    if (type === "multiple") {
      const currentValues = Array.isArray(value) ? value : []
      if (currentValues.includes(itemValue)) {
        newValue = currentValues.filter((v) => v !== itemValue)
      } else {
        newValue = [...currentValues, itemValue]
      }
    } else {
      // single mode
      if (value === itemValue && collapsible) {
        newValue = ""
      } else {
        newValue = itemValue
      }
    }

    if (onValueChange) {
      onValueChange(newValue)
    }
    
    if (controlledValue === undefined) {
      setUncontrolledValue(newValue)
    }
  }

  return (
    <AccordionContext.Provider value={{ value, onValueChange: handleValueChange, type }}>
      <div ref={ref} className={className} {...props} />
    </AccordionContext.Provider>
  )
})
Accordion.displayName = "Accordion"

const AccordionItem = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { value: string }
>(({ className, value, children, ...props }, ref) => (
  <AccordionItemContext.Provider value={{ value }}>
    <div ref={ref} className={cn("border-b", className)} {...props}>
      {children}
    </div>
  </AccordionItemContext.Provider>
))
AccordionItem.displayName = "AccordionItem"

const AccordionTrigger = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement>
>(({ className, children, onClick, ...props }, ref) => {
  const context = React.useContext(AccordionContext)
  const itemContext = React.useContext(AccordionItemContext)

  if (!context || !itemContext) return null

  const isOpen = Array.isArray(context.value) 
    ? context.value.includes(itemContext.value) 
    : context.value === itemContext.value

  return (
    <h3 className="flex">
      <button
        ref={ref}
        type="button"
        onClick={(e) => {
          context.onValueChange(itemContext.value)
          if (onClick) onClick(e)
        }}
        className={cn(
          "flex flex-1 items-center justify-between py-4 font-medium transition-all hover:underline [&[data-state=open]>svg]:rotate-180",
          className
        )}
        data-state={isOpen ? "open" : "closed"}
        {...props}
      >
        {children}
        <ChevronDown className="h-4 w-4 shrink-0 transition-transform duration-200" />
      </button>
    </h3>
  )
})
AccordionTrigger.displayName = "AccordionTrigger"

const AccordionContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, children, ...props }, ref) => {
  const context = React.useContext(AccordionContext)
  const itemContext = React.useContext(AccordionItemContext)

  if (!context || !itemContext) return null

  const isOpen = Array.isArray(context.value) 
    ? context.value.includes(itemContext.value) 
    : context.value === itemContext.value

  if (!isOpen) return null

  return (
    <div
      ref={ref}
      className="overflow-hidden text-sm transition-all data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down"
      data-state={isOpen ? "open" : "closed"}
      {...props}
    >
      <div className={cn("pb-4 pt-0", className)}>{children}</div>
    </div>
  )
})
AccordionContent.displayName = "AccordionContent"

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent }