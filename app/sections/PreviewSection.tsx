'use client'

import React, { useState } from 'react'
import { FiChevronDown, FiChevronRight, FiCheck, FiAlertTriangle, FiCopy, FiEdit2, FiUser, FiBriefcase, FiBookOpen, FiCode, FiAward } from 'react-icons/fi'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { copyToClipboard } from '@/lib/clipboard'

export interface ResumeProfile {
  contact: {
    full_name: string
    email: string
    phone: string
    location: string
    linkedin: string
  }
  work_experience: Array<{
    company: string
    title: string
    start_date: string
    end_date: string
    description: string
    standardized: boolean
  }>
  education: Array<{
    institution: string
    degree: string
    field: string
    start_date: string
    end_date: string
    gpa: string
    standardized: boolean
  }>
  skills: {
    technical: string[]
    soft: string[]
    languages: string[]
  }
  additional: {
    certifications: string[]
    publications: string[]
    awards: string[]
  }
}

interface PreviewSectionProps {
  profiles: ResumeProfile[]
  profileNames: string[]
  isLoading: boolean
  onUpdateProfile: (index: number, updated: ResumeProfile) => void
  editedFields: Set<string>
  onMarkEdited: (fieldPath: string) => void
}

function CollapsibleSection({ title, icon, defaultOpen, children }: { title: string; icon: React.ReactNode; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen ?? true)
  return (
    <div className="border border-slate-100 rounded-[0.625rem] overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2 px-4 py-3 bg-slate-50/50 hover:bg-slate-50 transition-colors text-left"
      >
        {open ? <FiChevronDown className="w-4 h-4 text-slate-400" /> : <FiChevronRight className="w-4 h-4 text-slate-400" />}
        <span className="text-slate-500">{icon}</span>
        <span className="text-sm font-medium text-slate-700 tracking-tight">{title}</span>
      </button>
      {open && <div className="px-4 py-3 space-y-3">{children}</div>}
    </div>
  )
}

function EditableField({ label, value, fieldPath, isEdited, onEdit, onMarkEdited }: {
  label: string
  value: string
  fieldPath: string
  isEdited: boolean
  onEdit: (val: string) => void
  onMarkEdited: (path: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [tempVal, setTempVal] = useState(value)

  if (editing) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-slate-400 w-24 flex-shrink-0">{label}</span>
        <Input
          value={tempVal}
          onChange={(e) => setTempVal(e.target.value)}
          onBlur={() => {
            setEditing(false)
            if (tempVal !== value) {
              onEdit(tempVal)
              onMarkEdited(fieldPath)
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              setEditing(false)
              if (tempVal !== value) {
                onEdit(tempVal)
                onMarkEdited(fieldPath)
              }
            }
            if (e.key === 'Escape') {
              setEditing(false)
              setTempVal(value)
            }
          }}
          autoFocus
          className="h-7 text-sm rounded-md"
        />
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 group cursor-pointer" onClick={() => { setEditing(true); setTempVal(value) }}>
      <span className="text-xs font-medium text-slate-400 w-24 flex-shrink-0">{label}</span>
      <span className="text-sm text-slate-700 flex-1">{value || '--'}</span>
      {isEdited && <Badge className="bg-amber-100 text-amber-700 border-0 text-[10px] px-1.5 py-0">edited</Badge>}
      <FiEdit2 className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
    </div>
  )
}

function StandardizationIcon({ standardized }: { standardized?: boolean }) {
  if (standardized === true) return <FiCheck className="w-3.5 h-3.5 text-emerald-500" title="Standardized" />
  if (standardized === false) return <FiAlertTriangle className="w-3.5 h-3.5 text-amber-500" title="Not standardized" />
  return null
}

function syntaxHighlight(json: string): React.ReactNode[] {
  const lines = json.split('\n')
  return lines.map((line, i) => {
    const colored = line
      .replace(/"([^"]+)"(?=\s*:)/g, '<k>"$1"</k>')
      .replace(/:\s*"([^"]*)"(,?)$/g, ': <s>"$1"</s>$2')
      .replace(/:\s*(true|false)(,?)$/g, ': <b>$1</b>$2')
      .replace(/:\s*(\d+\.?\d*)(,?)$/g, ': <n>$1</n>$2')

    return (
      <div key={i} className="flex">
        <span className="inline-block w-8 text-right mr-4 text-slate-300 select-none text-xs">{i + 1}</span>
        <span
          dangerouslySetInnerHTML={{
            __html: colored
              .replace(/<k>/g, '<span class="text-purple-600">')
              .replace(/<\/k>/g, '</span>')
              .replace(/<s>/g, '<span class="text-emerald-600">')
              .replace(/<\/s>/g, '</span>')
              .replace(/<b>/g, '<span class="text-blue-600">')
              .replace(/<\/b>/g, '</span>')
              .replace(/<n>/g, '<span class="text-orange-600">')
              .replace(/<\/n>/g, '</span>'),
          }}
        />
      </div>
    )
  })
}

export default function PreviewSection({ profiles, profileNames, isLoading, onUpdateProfile, editedFields, onMarkEdited }: PreviewSectionProps) {
  const [activeProfile, setActiveProfile] = useState(0)
  const [copied, setCopied] = useState(false)

  const currentProfile = profiles[activeProfile]

  const handleCopyJson = async () => {
    if (!currentProfile) return
    const success = await copyToClipboard(JSON.stringify(currentProfile, null, 2))
    if (success) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const updateContactField = (field: string, value: string) => {
    if (!currentProfile) return
    const updated = { ...currentProfile, contact: { ...currentProfile.contact, [field]: value } }
    onUpdateProfile(activeProfile, updated)
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full rounded-[0.625rem]" />
        <Skeleton className="h-32 w-full rounded-[0.875rem]" />
        <Skeleton className="h-48 w-full rounded-[0.875rem]" />
        <Skeleton className="h-24 w-full rounded-[0.875rem]" />
      </div>
    )
  }

  if (profiles.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-center">
        <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-4">
          <FiUser className="w-7 h-7 text-slate-300" />
        </div>
        <p className="text-sm font-medium text-slate-400 tracking-tight">Upload resumes to get started</p>
        <p className="text-xs text-slate-300 mt-1">Parsed profiles will appear here</p>
      </div>
    )
  }

  const jsonStr = JSON.stringify(currentProfile, null, 2)

  return (
    <div className="space-y-4">
      {profiles.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {profileNames.map((name, idx) => (
            <button
              key={idx}
              onClick={() => setActiveProfile(idx)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap',
                idx === activeProfile ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              )}
            >
              {name || `Resume ${idx + 1}`}
            </button>
          ))}
        </div>
      )}

      {currentProfile && (
        <Tabs defaultValue="formatted" className="w-full">
          <TabsList className="w-full grid grid-cols-2 rounded-[0.625rem] h-9">
            <TabsTrigger value="formatted" className="text-xs font-medium rounded-lg">Formatted View</TabsTrigger>
            <TabsTrigger value="raw" className="text-xs font-medium rounded-lg">Raw JSON</TabsTrigger>
          </TabsList>

          <TabsContent value="formatted" className="mt-3">
            <ScrollArea className="h-[calc(100vh-320px)] pr-2">
              <div className="space-y-3">
                <CollapsibleSection title="Contact Information" icon={<FiUser className="w-4 h-4" />} defaultOpen>
                  <div className="space-y-2.5">
                    {(['full_name', 'email', 'phone', 'location', 'linkedin'] as const).map((field) => (
                      <EditableField
                        key={field}
                        label={field.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                        value={currentProfile.contact?.[field] ?? ''}
                        fieldPath={`${activeProfile}.contact.${field}`}
                        isEdited={editedFields.has(`${activeProfile}.contact.${field}`)}
                        onEdit={(val) => updateContactField(field, val)}
                        onMarkEdited={onMarkEdited}
                      />
                    ))}
                  </div>
                </CollapsibleSection>

                <CollapsibleSection title="Work Experience" icon={<FiBriefcase className="w-4 h-4" />} defaultOpen>
                  {Array.isArray(currentProfile.work_experience) && currentProfile.work_experience.length > 0 ? (
                    <div className="space-y-3">
                      {currentProfile.work_experience.map((exp, i) => (
                        <Card key={i} className="border-slate-100 shadow-sm rounded-[0.625rem]">
                          <CardContent className="p-3 space-y-1.5">
                            <div className="flex items-start justify-between">
                              <div>
                                <p className="text-sm font-semibold text-slate-800">{exp?.title ?? 'Untitled'}</p>
                                <p className="text-xs text-slate-500">{exp?.company ?? ''}</p>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <StandardizationIcon standardized={exp?.standardized} />
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-normal">
                                  {exp?.start_date ?? ''} - {exp?.end_date ?? 'Present'}
                                </Badge>
                              </div>
                            </div>
                            {exp?.description && (
                              <p className="text-xs text-slate-600 leading-relaxed">{exp.description}</p>
                            )}
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">No work experience found</p>
                  )}
                </CollapsibleSection>

                <CollapsibleSection title="Education" icon={<FiBookOpen className="w-4 h-4" />}>
                  {Array.isArray(currentProfile.education) && currentProfile.education.length > 0 ? (
                    <div className="space-y-3">
                      {currentProfile.education.map((edu, i) => (
                        <Card key={i} className="border-slate-100 shadow-sm rounded-[0.625rem]">
                          <CardContent className="p-3 space-y-1.5">
                            <div className="flex items-start justify-between">
                              <div>
                                <p className="text-sm font-semibold text-slate-800">{edu?.degree ?? ''} {edu?.field ? `in ${edu.field}` : ''}</p>
                                <p className="text-xs text-slate-500">{edu?.institution ?? ''}</p>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <StandardizationIcon standardized={edu?.standardized} />
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-normal">
                                  {edu?.start_date ?? ''} - {edu?.end_date ?? ''}
                                </Badge>
                              </div>
                            </div>
                            {edu?.gpa && <p className="text-xs text-slate-500">GPA: {edu.gpa}</p>}
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">No education found</p>
                  )}
                </CollapsibleSection>

                <CollapsibleSection title="Skills" icon={<FiCode className="w-4 h-4" />}>
                  <div className="space-y-3">
                    {[
                      { label: 'Technical', items: currentProfile.skills?.technical, color: 'bg-blue-50 text-blue-700 border-blue-200' },
                      { label: 'Soft Skills', items: currentProfile.skills?.soft, color: 'bg-violet-50 text-violet-700 border-violet-200' },
                      { label: 'Languages', items: currentProfile.skills?.languages, color: 'bg-teal-50 text-teal-700 border-teal-200' },
                    ].map((group) => (
                      <div key={group.label}>
                        <p className="text-xs font-medium text-slate-400 mb-1.5">{group.label}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {Array.isArray(group.items) && group.items.length > 0 ? (
                            group.items.map((skill, j) => (
                              <Badge key={j} variant="outline" className={cn('text-[11px] px-2 py-0.5 font-normal', group.color)}>
                                {skill}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-xs text-slate-300">None listed</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CollapsibleSection>

                <CollapsibleSection title="Additional" icon={<FiAward className="w-4 h-4" />}>
                  <div className="space-y-3">
                    {[
                      { label: 'Certifications', items: currentProfile.additional?.certifications },
                      { label: 'Publications', items: currentProfile.additional?.publications },
                      { label: 'Awards', items: currentProfile.additional?.awards },
                    ].map((group) => (
                      <div key={group.label}>
                        <p className="text-xs font-medium text-slate-400 mb-1">{group.label}</p>
                        {Array.isArray(group.items) && group.items.length > 0 ? (
                          <ul className="space-y-1">
                            {group.items.map((item, j) => (
                              <li key={j} className="text-xs text-slate-600 flex items-start gap-2">
                                <FiCheck className="w-3 h-3 text-emerald-500 mt-0.5 flex-shrink-0" />
                                {item}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-xs text-slate-300">None listed</span>
                        )}
                      </div>
                    ))}
                  </div>
                </CollapsibleSection>
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="raw" className="mt-3">
            <div className="relative">
              <button
                onClick={handleCopyJson}
                className="absolute top-3 right-3 z-10 p-1.5 rounded-md bg-slate-100 hover:bg-slate-200 transition-colors"
                title="Copy JSON"
              >
                {copied ? <FiCheck className="w-3.5 h-3.5 text-emerald-600" /> : <FiCopy className="w-3.5 h-3.5 text-slate-500" />}
              </button>
              <ScrollArea className="h-[calc(100vh-320px)]">
                <pre className="bg-slate-50 border border-slate-100 rounded-[0.875rem] p-4 text-xs font-mono leading-5 overflow-x-auto">
                  {syntaxHighlight(jsonStr)}
                </pre>
              </ScrollArea>
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}
