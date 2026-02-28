'use client'

import React, { useCallback, useRef } from 'react'
import { FiUpload, FiFile, FiX, FiTrash2, FiLoader } from 'react-icons/fi'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export interface QueuedFile {
  id: string
  file: File
  name: string
  size: number
  type: string
  status: 'queued' | 'uploading' | 'processing' | 'parsed' | 'error'
  error?: string
}

interface UploadSectionProps {
  files: QueuedFile[]
  onAddFiles: (files: File[]) => void
  onRemoveFile: (id: string) => void
  onClearAll: () => void
  onParse: () => void
  isParsing: boolean
  hasResults: boolean
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function getFileExtension(name: string): string {
  const ext = name.split('.').pop()?.toUpperCase() ?? 'FILE'
  return ext
}

export default function UploadSection({
  files,
  onAddFiles,
  onRemoveFile,
  onClearAll,
  onParse,
  isParsing,
  hasResults,
}: UploadSectionProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = React.useState(false)

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setDragOver(false)
      const droppedFiles = Array.from(e.dataTransfer.files).filter(
        (f) => f.name.endsWith('.pdf') || f.name.endsWith('.docx') || f.name.endsWith('.doc')
      )
      if (droppedFiles.length > 0) onAddFiles(droppedFiles)
    },
    [onAddFiles]
  )

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
  }, [])

  const handleBrowse = useCallback(() => {
    inputRef.current?.click()
  }, [])

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const selected = e.target.files
      if (selected) {
        onAddFiles(Array.from(selected))
        e.target.value = ''
      }
    },
    [onAddFiles]
  )

  const statusColor: Record<string, string> = {
    queued: 'bg-slate-100 text-slate-600',
    uploading: 'bg-blue-100 text-blue-700',
    processing: 'bg-amber-100 text-amber-700',
    parsed: 'bg-emerald-100 text-emerald-700',
    error: 'bg-red-100 text-red-700',
  }

  return (
    <div className="space-y-4">
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={handleBrowse}
        className={cn(
          'border-2 border-dashed rounded-[0.875rem] p-8 text-center cursor-pointer transition-all duration-200',
          dragOver
            ? 'border-slate-900 bg-slate-50'
            : 'border-slate-300 hover:border-slate-400 bg-white/50'
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,.doc"
          multiple
          className="hidden"
          onChange={handleInputChange}
        />
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center">
            <FiUpload className="w-5 h-5 text-slate-500" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-700 tracking-tight">Drop resumes here or browse</p>
            <p className="text-xs text-slate-400 mt-1">Supports PDF, DOCX files</p>
          </div>
        </div>
      </div>

      {files.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">File Queue ({files.length})</p>
            <button
              onClick={onClearAll}
              className="text-xs text-slate-400 hover:text-red-500 transition-colors flex items-center gap-1"
              disabled={isParsing}
            >
              <FiTrash2 className="w-3 h-3" /> Clear All
            </button>
          </div>

          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {files.map((f) => (
              <div
                key={f.id}
                className="flex items-center gap-3 px-3 py-2.5 rounded-[0.625rem] bg-white border border-slate-100 shadow-sm"
              >
                <FiFile className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-700 truncate">{f.name}</p>
                  <p className="text-xs text-slate-400">{formatFileSize(f.size)}</p>
                  {f.error && <p className="text-xs text-red-500 mt-0.5">{f.error}</p>}
                </div>
                <Badge variant="outline" className="text-[10px] px-1.5 py-0.5 font-medium">
                  {getFileExtension(f.name)}
                </Badge>
                <Badge className={cn('text-[10px] px-1.5 py-0.5 font-medium border-0', statusColor[f.status] ?? 'bg-slate-100 text-slate-600')}>
                  {f.status === 'uploading' || f.status === 'processing' ? (
                    <span className="flex items-center gap-1">
                      <FiLoader className="w-3 h-3 animate-spin" />
                      {f.status}
                    </span>
                  ) : (
                    f.status
                  )}
                </Badge>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    onRemoveFile(f.id)
                  }}
                  disabled={isParsing}
                  className="text-slate-300 hover:text-red-500 transition-colors"
                >
                  <FiX className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <Button
            onClick={onParse}
            disabled={isParsing || files.every((f) => f.status === 'parsed')}
            className="w-full mt-3 bg-slate-900 hover:bg-slate-800 text-white rounded-[0.625rem] h-10 font-medium tracking-tight"
          >
            {isParsing ? (
              <span className="flex items-center gap-2">
                <FiLoader className="w-4 h-4 animate-spin" />
                Parsing Resumes...
              </span>
            ) : (
              'Parse Resumes'
            )}
          </Button>
        </div>
      )}

      {files.length === 0 && !hasResults && (
        <div className="text-center py-4">
          <p className="text-sm text-slate-400">Upload PDF or DOCX resume files to extract structured data</p>
        </div>
      )}
    </div>
  )
}
