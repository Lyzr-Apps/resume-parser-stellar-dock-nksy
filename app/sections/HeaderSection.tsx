'use client'

import React from 'react'
import { FiFileText } from 'react-icons/fi'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'

interface HeaderSectionProps {
  sampleMode: boolean
  onSampleModeChange: (val: boolean) => void
}

export default function HeaderSection({ sampleMode, onSampleModeChange }: HeaderSectionProps) {
  return (
    <header className="w-full backdrop-blur-[16px] bg-white/75 border-b border-white/18 shadow-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[0.875rem] bg-slate-900 flex items-center justify-center shadow-md">
            <FiFileText className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">ResumeParser Pro</h1>
            <p className="text-xs text-slate-500 font-normal tracking-tight">AI-Powered Resume Extraction & Standardization</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="sample-toggle" className="text-sm text-slate-500 font-medium cursor-pointer">Sample Data</Label>
          <Switch
            id="sample-toggle"
            checked={sampleMode}
            onCheckedChange={onSampleModeChange}
          />
        </div>
      </div>
    </header>
  )
}
