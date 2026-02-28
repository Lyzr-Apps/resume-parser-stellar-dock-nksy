'use client'

import React, { useState } from 'react'
import { FiDownload, FiCopy, FiCheck, FiPackage } from 'react-icons/fi'
import { Button } from '@/components/ui/button'
import { copyToClipboard } from '@/lib/clipboard'
import type { ResumeProfile } from './PreviewSection'

interface ExportBarProps {
  profiles: ResumeProfile[]
  profileNames: string[]
  activeIndex: number
}

export default function ExportBar({ profiles, profileNames, activeIndex }: ExportBarProps) {
  const [copied, setCopied] = useState(false)

  if (profiles.length === 0) return null

  const downloadJson = (profile: ResumeProfile, name: string) => {
    const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const safeName = (name || 'resume').replace(/[^a-z0-9]/gi, '_').toLowerCase()
    a.download = `${safeName}_parsed.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const downloadAll = () => {
    const combined = profiles.map((p, i) => ({
      profile_name: profileNames[i] || `Resume ${i + 1}`,
      ...p,
    }))
    const blob = new Blob([JSON.stringify(combined, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'all_resumes_parsed.json'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handleCopy = async () => {
    const current = profiles[activeIndex]
    if (!current) return
    const success = await copyToClipboard(JSON.stringify(current, null, 2))
    if (success) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const currentName = profileNames[activeIndex] || `Resume ${activeIndex + 1}`
  const currentProfile = profiles[activeIndex]

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 backdrop-blur-[16px] bg-white/80 border-t border-slate-200/60 shadow-lg">
      <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
        <p className="text-xs text-slate-500 font-medium">
          {profiles.length} resume{profiles.length !== 1 ? 's' : ''} parsed
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className="text-xs h-8 rounded-lg gap-1.5"
          >
            {copied ? <FiCheck className="w-3.5 h-3.5 text-emerald-600" /> : <FiCopy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
          {profiles.length > 1 && (
            <Button
              variant="outline"
              size="sm"
              onClick={downloadAll}
              className="text-xs h-8 rounded-lg gap-1.5"
            >
              <FiPackage className="w-3.5 h-3.5" />
              Export All
            </Button>
          )}
          {currentProfile && (
            <Button
              size="sm"
              onClick={() => downloadJson(currentProfile, currentName)}
              className="text-xs h-8 rounded-lg gap-1.5 bg-slate-900 hover:bg-slate-800 text-white"
            >
              <FiDownload className="w-3.5 h-3.5" />
              Download JSON
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
