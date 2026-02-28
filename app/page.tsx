'use client'

import React, { useState, useCallback, useRef } from 'react'
import { callAIAgent, uploadFiles } from '@/lib/aiAgent'
import type { AIAgentResponse } from '@/lib/aiAgent'
import { Badge } from '@/components/ui/badge'
import { FiCpu, FiActivity } from 'react-icons/fi'

import HeaderSection from './sections/HeaderSection'
import UploadSection from './sections/UploadSection'
import type { QueuedFile } from './sections/UploadSection'
import PreviewSection from './sections/PreviewSection'
import type { ResumeProfile } from './sections/PreviewSection'
import ExportBar from './sections/ExportBar'

const AGENT_ID = '69a27955a96eb35aa78a9c67'

/**
 * Robustly extract ResumeProfile from agent response.
 * The response can be nested in multiple ways depending on how
 * the API route normalizes it. We try all known paths.
 */
function extractResumeProfile(result: AIAgentResponse): ResumeProfile | null {
  if (!result?.success) return null

  const response = result.response
  if (!response) return null

  // Helper: check if an object looks like a ResumeProfile
  const isResumeProfile = (obj: any): obj is ResumeProfile => {
    if (!obj || typeof obj !== 'object') return false
    return (
      'contact' in obj ||
      'work_experience' in obj ||
      'education' in obj ||
      'skills' in obj
    )
  }

  // Helper: try to parse a string as JSON
  const tryParseJson = (val: any): any => {
    if (typeof val === 'string') {
      try { return JSON.parse(val) } catch { return null }
    }
    return val
  }

  // Path 1: response.result is directly the profile
  const r = response.result
  if (isResumeProfile(r)) return r as ResumeProfile

  // Path 2: response.result is a string that parses to profile
  const parsed = tryParseJson(r)
  if (isResumeProfile(parsed)) return parsed as ResumeProfile

  // Path 3: response.result.text is a JSON string
  if (r && typeof r === 'object') {
    const textParsed = tryParseJson((r as any).text)
    if (isResumeProfile(textParsed)) return textParsed as ResumeProfile

    // Path 4: response.result.response contains the profile
    const innerResponse = (r as any).response
    if (isResumeProfile(innerResponse)) return innerResponse as ResumeProfile
    const innerParsed = tryParseJson(innerResponse)
    if (isResumeProfile(innerParsed)) return innerParsed as ResumeProfile

    // Path 5: response.result.result contains the profile
    const innerResult = (r as any).result
    if (isResumeProfile(innerResult)) return innerResult as ResumeProfile
    const innerResultParsed = tryParseJson(innerResult)
    if (isResumeProfile(innerResultParsed)) return innerResultParsed as ResumeProfile

    // Path 6: response.result.data contains the profile
    const innerData = (r as any).data
    if (isResumeProfile(innerData)) return innerData as ResumeProfile
    const innerDataParsed = tryParseJson(innerData)
    if (isResumeProfile(innerDataParsed)) return innerDataParsed as ResumeProfile
  }

  // Path 7: raw_response at top level
  if (result.raw_response) {
    const rawParsed = tryParseJson(result.raw_response)
    if (isResumeProfile(rawParsed)) return rawParsed as ResumeProfile
    if (rawParsed && typeof rawParsed === 'object') {
      if (isResumeProfile(rawParsed.result)) return rawParsed.result as ResumeProfile
      if (isResumeProfile(rawParsed.response)) return rawParsed.response as ResumeProfile
      if (rawParsed.response?.result && isResumeProfile(rawParsed.response.result))
        return rawParsed.response.result as ResumeProfile
    }
  }

  // Path 8: response.message is a JSON string with the profile
  if (response.message) {
    const msgParsed = tryParseJson(response.message)
    if (isResumeProfile(msgParsed)) return msgParsed as ResumeProfile
  }

  // Fallback: if result has at least some resume fields, use it with defaults
  if (r && typeof r === 'object' && Object.keys(r).length > 0) {
    const candidate: any = r
    // Check if it may be wrapped one more level
    const keys = Object.keys(candidate)
    if (keys.length === 1 && typeof candidate[keys[0]] === 'object') {
      const inner = candidate[keys[0]]
      if (isResumeProfile(inner)) return inner as ResumeProfile
    }
  }

  console.warn('[ResumeParser] Could not extract profile from agent response:', JSON.stringify(result, null, 2).slice(0, 2000))
  return null
}

/**
 * Ensure a ResumeProfile has all required fields with safe defaults.
 */
function sanitizeProfile(profile: ResumeProfile): ResumeProfile {
  return {
    contact: {
      full_name: profile.contact?.full_name ?? '',
      email: profile.contact?.email ?? '',
      phone: profile.contact?.phone ?? '',
      location: profile.contact?.location ?? '',
      linkedin: profile.contact?.linkedin ?? '',
    },
    work_experience: Array.isArray(profile.work_experience)
      ? profile.work_experience.map((exp) => ({
          company: exp?.company ?? '',
          title: exp?.title ?? '',
          start_date: exp?.start_date ?? '',
          end_date: exp?.end_date ?? '',
          description: exp?.description ?? '',
          standardized: exp?.standardized ?? false,
        }))
      : [],
    education: Array.isArray(profile.education)
      ? profile.education.map((edu) => ({
          institution: edu?.institution ?? '',
          degree: edu?.degree ?? '',
          field: edu?.field ?? '',
          start_date: edu?.start_date ?? '',
          end_date: edu?.end_date ?? '',
          gpa: edu?.gpa ?? '',
          standardized: edu?.standardized ?? false,
        }))
      : [],
    skills: {
      technical: Array.isArray(profile.skills?.technical) ? profile.skills.technical : [],
      soft: Array.isArray(profile.skills?.soft) ? profile.skills.soft : [],
      languages: Array.isArray(profile.skills?.languages) ? profile.skills.languages : [],
    },
    additional: {
      certifications: Array.isArray(profile.additional?.certifications) ? profile.additional.certifications : [],
      publications: Array.isArray(profile.additional?.publications) ? profile.additional.publications : [],
      awards: Array.isArray(profile.additional?.awards) ? profile.additional.awards : [],
    },
  }
}

const THEME_VARS = {
  '--background': '210 20% 97%',
  '--foreground': '222 47% 11%',
  '--card': '0 0% 98%',
  '--card-foreground': '222 47% 11%',
  '--primary': '222 47% 11%',
  '--primary-foreground': '0 0% 100%',
  '--muted': '215 20% 95%',
  '--muted-foreground': '215 16% 47%',
  '--border': '220 13% 91%',
  '--ring': '222 47% 11%',
  '--accent': '215 20% 95%',
  '--accent-foreground': '222 47% 11%',
  '--destructive': '0 84% 60%',
  '--destructive-foreground': '0 0% 100%',
} as React.CSSProperties

const SAMPLE_PROFILE: ResumeProfile = {
  contact: {
    full_name: 'Alexandra Chen',
    email: 'alexandra.chen@example.com',
    phone: '+1-415-555-0192',
    location: 'San Francisco, CA',
    linkedin: 'linkedin.com/in/alexandrachen',
  },
  work_experience: [
    {
      company: 'TechVision Inc.',
      title: 'Senior Software Engineer',
      start_date: '2021-03',
      end_date: '2024-01',
      description: 'Led the development of a real-time data pipeline processing 2M+ events/day. Mentored a team of 5 junior engineers and implemented CI/CD pipelines reducing deployment time by 60%.',
      standardized: true,
    },
    {
      company: 'DataFlow Systems',
      title: 'Software Engineer',
      start_date: '2018-06',
      end_date: '2021-02',
      description: 'Built RESTful APIs serving 10K+ requests/min. Designed and implemented microservices architecture using Go and Kubernetes.',
      standardized: true,
    },
  ],
  education: [
    {
      institution: 'Stanford University',
      degree: 'Master of Science',
      field: 'Computer Science',
      start_date: '2016-09',
      end_date: '2018-06',
      gpa: '3.92',
      standardized: true,
    },
    {
      institution: 'University of California, Berkeley',
      degree: 'Bachelor of Science',
      field: 'Electrical Engineering & Computer Science',
      start_date: '2012-08',
      end_date: '2016-05',
      gpa: '3.85',
      standardized: true,
    },
  ],
  skills: {
    technical: ['Python', 'Go', 'TypeScript', 'React', 'Kubernetes', 'AWS', 'PostgreSQL', 'Redis', 'Docker', 'GraphQL'],
    soft: ['Leadership', 'Technical Writing', 'Mentoring', 'Cross-functional Collaboration'],
    languages: ['English (Native)', 'Mandarin (Fluent)', 'French (Conversational)'],
  },
  additional: {
    certifications: ['AWS Solutions Architect Professional', 'Certified Kubernetes Administrator (CKA)'],
    publications: ['Scalable Event Processing with Apache Kafka - IEEE 2023'],
    awards: ['TechVision Engineering Excellence Award 2023', 'Stanford CS Outstanding Graduate Student 2018'],
  },
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default function Page() {
  const [sampleMode, setSampleMode] = useState(false)
  const [files, setFiles] = useState<QueuedFile[]>([])
  const [profiles, setProfiles] = useState<ResumeProfile[]>([])
  const [profileNames, setProfileNames] = useState<string[]>([])
  const [isParsing, setIsParsing] = useState(false)
  const [editedFields, setEditedFields] = useState<Set<string>>(new Set())
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [agentError, setAgentError] = useState<string | null>(null)
  const fileIdCounter = useRef(0)

  const handleSampleModeChange = useCallback((val: boolean) => {
    setSampleMode(val)
    if (val) {
      setProfiles([SAMPLE_PROFILE])
      setProfileNames(['Alexandra Chen'])
      setFiles([
        {
          id: 'sample-1',
          file: new File([], 'alexandra_chen_resume.pdf'),
          name: 'alexandra_chen_resume.pdf',
          size: 245760,
          type: 'application/pdf',
          status: 'parsed',
        },
      ])
      setAgentError(null)
    } else {
      setProfiles([])
      setProfileNames([])
      setFiles([])
      setEditedFields(new Set())
    }
  }, [])

  const handleAddFiles = useCallback((newFiles: File[]) => {
    const queued: QueuedFile[] = newFiles.map((f) => {
      fileIdCounter.current += 1
      return {
        id: `file-${fileIdCounter.current}`,
        file: f,
        name: f.name,
        size: f.size,
        type: f.type,
        status: 'queued' as const,
      }
    })
    setFiles((prev) => [...prev, ...queued])
  }, [])

  const handleRemoveFile = useCallback((id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id))
  }, [])

  const handleClearAll = useCallback(() => {
    setFiles([])
    setProfiles([])
    setProfileNames([])
    setAgentError(null)
    setEditedFields(new Set())
  }, [])

  const handleParse = useCallback(async () => {
    const queuedFiles = files.filter((f) => f.status === 'queued' || f.status === 'error')
    if (queuedFiles.length === 0) return

    setIsParsing(true)
    setAgentError(null)
    setActiveAgentId(AGENT_ID)

    setFiles((prev) =>
      prev.map((f) =>
        f.status === 'queued' || f.status === 'error'
          ? { ...f, status: 'uploading' as const, error: undefined }
          : f
      )
    )

    try {
      const rawFiles = queuedFiles.map((qf) => qf.file)
      const uploadResult = await uploadFiles(rawFiles)

      if (!uploadResult.success) {
        setFiles((prev) =>
          prev.map((f) =>
            f.status === 'uploading'
              ? { ...f, status: 'error' as const, error: uploadResult.error ?? 'Upload failed' }
              : f
          )
        )
        setAgentError(uploadResult.error ?? 'Upload failed')
        setIsParsing(false)
        setActiveAgentId(null)
        return
      }

      setFiles((prev) =>
        prev.map((f) =>
          f.status === 'uploading' ? { ...f, status: 'processing' as const } : f
        )
      )

      const assetIds = Array.isArray(uploadResult.asset_ids) ? uploadResult.asset_ids : []

      const message =
        'Parse the uploaded resume(s). Extract all contact information, work experience, education, skills, certifications, publications, and awards. Standardize all dates to ISO format (YYYY-MM), normalize phone numbers to E.164 format, and apply title case to names and titles. Return the structured JSON profile.'

      const result = await callAIAgent(message, AGENT_ID, { assets: assetIds })

      console.log('[ResumeParser] Agent response:', JSON.stringify(result, null, 2).slice(0, 3000))

      if (result.success) {
        const profileData = extractResumeProfile(result)

        if (profileData) {
          const safeProfile = sanitizeProfile(profileData)
          console.log('[ResumeParser] Extracted profile:', safeProfile.contact?.full_name)
          setProfiles((prev) => [...prev, safeProfile])
          setProfileNames((prev) => [
            ...prev,
            safeProfile.contact?.full_name || 'Unknown',
          ])
          setFiles((prev) =>
            prev.map((f) =>
              f.status === 'processing' ? { ...f, status: 'parsed' as const } : f
            )
          )
        } else {
          // Agent returned success but we couldn't extract a profile
          console.error('[ResumeParser] Agent succeeded but no profile extracted from response')
          setFiles((prev) =>
            prev.map((f) =>
              f.status === 'processing'
                ? { ...f, status: 'error' as const, error: 'Could not extract resume data from agent response' }
                : f
            )
          )
          setAgentError('Agent responded but resume data could not be extracted. Please try again.')
        }
      } else {
        const errMsg = result?.error ?? 'Parsing failed'
        console.error('[ResumeParser] Agent error:', errMsg)
        setFiles((prev) =>
          prev.map((f) =>
            f.status === 'processing'
              ? { ...f, status: 'error' as const, error: errMsg }
              : f
          )
        )
        setAgentError(errMsg)
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'An unexpected error occurred'
      setFiles((prev) =>
        prev.map((f) =>
          f.status === 'uploading' || f.status === 'processing'
            ? { ...f, status: 'error' as const, error: errMsg }
            : f
        )
      )
      setAgentError(errMsg)
    } finally {
      setIsParsing(false)
      setActiveAgentId(null)
    }
  }, [files])

  const handleUpdateProfile = useCallback(
    (index: number, updated: ResumeProfile) => {
      setProfiles((prev) => {
        const next = [...prev]
        next[index] = updated
        return next
      })
    },
    []
  )

  const handleMarkEdited = useCallback((fieldPath: string) => {
    setEditedFields((prev) => {
      const next = new Set(prev)
      next.add(fieldPath)
      return next
    })
  }, [])

  const displayProfiles =
    sampleMode && profiles.length === 0 ? [SAMPLE_PROFILE] : profiles
  const displayNames =
    sampleMode && profileNames.length === 0 ? ['Alexandra Chen'] : profileNames

  return (
    <ErrorBoundary>
      <div style={THEME_VARS} className="min-h-screen font-sans">
        <div
          className="min-h-screen"
          style={{
            background:
              'linear-gradient(135deg, hsl(210, 20%, 97%) 0%, hsl(220, 25%, 95%) 35%, hsl(200, 20%, 96%) 70%, hsl(230, 15%, 97%) 100%)',
          }}
        >
          <HeaderSection
            sampleMode={sampleMode}
            onSampleModeChange={handleSampleModeChange}
          />

          <main className="max-w-7xl mx-auto px-6 py-8 pb-24">
            {agentError && (
              <div className="mb-6 px-4 py-3 rounded-[0.875rem] bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
                <span className="font-medium">Error:</span> {agentError}
                <button
                  onClick={() => setAgentError(null)}
                  className="ml-auto text-red-400 hover:text-red-600 text-xs font-medium"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div
              className={
                displayProfiles.length > 0
                  ? 'grid grid-cols-1 lg:grid-cols-5 gap-6'
                  : ''
              }
            >
              <div
                className={
                  displayProfiles.length > 0
                    ? 'lg:col-span-2'
                    : 'max-w-lg mx-auto'
                }
              >
                <div className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] rounded-[0.875rem] shadow-md p-5">
                  <h2 className="text-sm font-semibold text-slate-700 tracking-tight mb-4">
                    Upload Resumes
                  </h2>
                  <UploadSection
                    files={files}
                    onAddFiles={handleAddFiles}
                    onRemoveFile={handleRemoveFile}
                    onClearAll={handleClearAll}
                    onParse={handleParse}
                    isParsing={isParsing}
                    hasResults={displayProfiles.length > 0}
                  />
                </div>
              </div>

              {displayProfiles.length > 0 && (
                <div className="lg:col-span-3">
                  <div className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] rounded-[0.875rem] shadow-md p-5">
                    <h2 className="text-sm font-semibold text-slate-700 tracking-tight mb-4">
                      Parsed Results
                    </h2>
                    <PreviewSection
                      profiles={displayProfiles}
                      profileNames={displayNames}
                      isLoading={isParsing}
                      onUpdateProfile={handleUpdateProfile}
                      editedFields={editedFields}
                      onMarkEdited={handleMarkEdited}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="mt-8">
              <div className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] rounded-[0.875rem] shadow-sm p-4">
                <div className="flex items-center gap-2 mb-2">
                  <FiCpu className="w-4 h-4 text-slate-400" />
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Agent Status
                  </h3>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-2 h-2 rounded-full ${activeAgentId ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`}
                    />
                    <span className="text-xs text-slate-600 font-medium">
                      Resume Parsing Agent
                    </span>
                  </div>
                  <Badge
                    variant="outline"
                    className="text-[10px] px-1.5 py-0 font-mono"
                  >
                    {AGENT_ID.slice(0, 8)}...
                  </Badge>
                  {activeAgentId && (
                    <Badge className="bg-emerald-100 text-emerald-700 border-0 text-[10px] px-1.5 py-0 flex items-center gap-1">
                      <FiActivity className="w-3 h-3" />
                      Active
                    </Badge>
                  )}
                  {!activeAgentId && (
                    <span className="text-[10px] text-slate-400">Idle</span>
                  )}
                </div>
              </div>
            </div>
          </main>

          <ExportBar
            profiles={displayProfiles}
            profileNames={displayNames}
            activeIndex={0}
          />
        </div>
      </div>
    </ErrorBoundary>
  )
}
