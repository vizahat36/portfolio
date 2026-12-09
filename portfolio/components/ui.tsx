'use client'
import {Slot} from '@radix-ui/react-slot'
import {cva,type VariantProps} from 'class-variance-authority'
import {clsx,type ClassValue} from 'clsx'
import {twMerge} from 'tailwind-merge'
import * as AlertDialog from '@radix-ui/react-alert-dialog'
import type {ComponentProps,ReactNode} from 'react'

export const cn=(...values:ClassValue[])=>twMerge(clsx(values))
const buttonVariants=cva('button',{variants:{variant:{primary:'button-primary',outline:'button-outline',ghost:'button-ghost',danger:'button-danger'}},defaultVariants:{variant:'outline'}})
export function Button({asChild=false,variant,className,...props}:ComponentProps<'button'>&VariantProps<typeof buttonVariants>&{asChild?:boolean}){
  const Element=asChild?Slot:'button'
  return <Element className={cn(buttonVariants({variant}),className)} {...props}/>
}
export function Confirm({trigger,title,description,onConfirm}: {trigger:ReactNode;title:string;description:string;onConfirm:()=>void}){
  return <AlertDialog.Root><AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger><AlertDialog.Portal>
    <AlertDialog.Overlay className="modal-overlay"/><AlertDialog.Content className="modal">
      <AlertDialog.Title className="modal-title">{title}</AlertDialog.Title>
      <AlertDialog.Description className="muted">{description}</AlertDialog.Description>
      <div className="actions"><AlertDialog.Cancel asChild><Button>Cancel</Button></AlertDialog.Cancel>
      <AlertDialog.Action asChild><Button variant="danger" onClick={onConfirm}>Confirm</Button></AlertDialog.Action></div>
    </AlertDialog.Content></AlertDialog.Portal></AlertDialog.Root>
}
