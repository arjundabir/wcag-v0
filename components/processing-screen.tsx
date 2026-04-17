'use client'

import { useState, useCallback, useRef } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Spinner } from '@/components/ui/spinner'
import { FileText, Upload, X, CheckCircle2, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ProcessingState } from '@/app/page'

interface ProcessingScreenProps {
  processingState: ProcessingState
  onAddFiles: (newFiles: { originalName: string; uploadedName: string; publicUrl: string }[]) => void
  onStartOver: () => void
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function getFileExtension(filename: string): string {
  const parts = filename.split('.')
  return parts.length > 1 ? parts.pop()?.toUpperCase() || '' : ''
}

interface PendingFile {
  id: string
  file: File
  status: 'pending' | 'uploading' | 'complete' | 'error'
}

export function ProcessingScreen({ processingState, onAddFiles, onStartOver }: ProcessingScreenProps) {
  const [showAddFiles, setShowAddFiles] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const addPendingFiles = useCallback((newFiles: FileList | null) => {
    if (!newFiles) return
    setError(null)

    const fileItems: PendingFile[] = Array.from(newFiles).map((file) => ({
      id: `${file.name}-${Date.now()}-${Math.random()}`,
      file,
      status: 'pending' as const,
    }))

    setPendingFiles((prev) => [...prev, ...fileItems])
  }, [])

  const removePendingFile = useCallback((id: string) => {
    setPendingFiles((prev) => prev.filter((f) => f.id !== id))
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    addPendingFiles(e.dataTransfer.files)
  }, [addPendingFiles])

  const handleClick = useCallback(() => {
    inputRef.current?.click()
  }, [])

  const handleUploadMore = useCallback(async () => {
    if (pendingFiles.length === 0) return

    setIsUploading(true)
    setError(null)

    setPendingFiles((prev) =>
      prev.map((f) => ({ ...f, status: 'uploading' as const }))
    )

    try {
      const formData = new FormData()
      pendingFiles.forEach((f) => formData.append('files', f.file))
      formData.append('email', processingState.email)

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Upload failed')
      }

      const data = await response.json()

      onAddFiles(data.files)
      setPendingFiles([])
      setShowAddFiles(false)
      setIsUploading(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
      setPendingFiles((prev) =>
        prev.map((f) => ({ ...f, status: 'error' as const }))
      )
      setIsUploading(false)
    }
  }, [pendingFiles, processingState.email, onAddFiles])

  return (
    <Card className="rounded-xl shadow-lg border-border/50">
      <CardHeader className="text-center pb-2">
        <CardTitle className="text-2xl font-semibold tracking-tight">
          Making your PDFs accessible
        </CardTitle>
        <CardDescription className="text-muted-foreground">
          We&apos;ll send a notification to <span className="font-medium text-foreground">{processingState.email}</span> when your files are ready.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Uploaded File List */}
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">
            Files being processed ({processingState.files.length})
          </p>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {processingState.files.map((file, index) => (
              <div
                key={index}
                className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 border border-border/50"
              >
                <div className="p-2 rounded-md bg-background">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate text-foreground">
                    {file.originalName}
                  </p>
                </div>
                <Badge variant="secondary" className="text-xs shrink-0">
                  {getFileExtension(file.originalName)}
                </Badge>
                <Badge variant="secondary" className="text-xs shrink-0">
                  <Spinner className="h-3 w-3 mr-1" />
                  Processing
                </Badge>
              </div>
            ))}
          </div>
        </div>

        {/* Add More Files Section */}
        {showAddFiles ? (
          <div className="space-y-4 p-4 rounded-lg border border-border bg-muted/30">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-foreground">Add more files</p>
              <button
                onClick={() => {
                  setShowAddFiles(false)
                  setPendingFiles([])
                  setError(null)
                }}
                className="p-1 rounded-md hover:bg-background transition-colors"
                aria-label="Cancel adding files"
              >
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>

            {/* Drop Zone */}
            <div
              onClick={isUploading ? undefined : handleClick}
              onDragOver={isUploading ? undefined : handleDragOver}
              onDragLeave={isUploading ? undefined : handleDragLeave}
              onDrop={isUploading ? undefined : handleDrop}
              className={cn(
                'relative border-2 border-dashed rounded-lg p-8 text-center transition-all duration-200',
                isUploading
                  ? 'border-border bg-muted/30 cursor-not-allowed opacity-60'
                  : isDragging
                    ? 'border-primary bg-primary/5 cursor-copy'
                    : 'border-border hover:border-primary/50 hover:bg-muted/50 cursor-pointer'
              )}
            >
              <input
                ref={inputRef}
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.ppt,.pptx"
                onChange={(e) => addPendingFiles(e.target.files)}
                className="hidden"
                disabled={isUploading}
              />
              <div className="flex flex-col items-center gap-2">
                <Upload className={cn(
                  'h-5 w-5 transition-colors',
                  isDragging ? 'text-primary' : 'text-muted-foreground'
                )} />
                <p className="text-sm text-muted-foreground">
                  {isDragging ? 'Drop files here' : 'Drag and drop or click to browse'}
                </p>
              </div>
            </div>

            {/* Pending Files */}
            {pendingFiles.length > 0 && (
              <div className="space-y-2">
                {pendingFiles.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center gap-3 p-3 rounded-lg bg-background border border-border/50"
                  >
                    <div className="p-2 rounded-md bg-muted">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate text-foreground">
                        {file.file.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatFileSize(file.file.size)}
                      </p>
                    </div>
                    <Badge variant="secondary" className="text-xs shrink-0">
                      {getFileExtension(file.file.name)}
                    </Badge>
                    {isUploading ? (
                      file.status === 'complete' ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      ) : file.status === 'error' ? (
                        <Badge variant="destructive" className="text-xs">
                          Error
                        </Badge>
                      ) : (
                        <Spinner className="h-4 w-4 shrink-0" />
                      )
                    ) : (
                      <button
                        onClick={() => removePendingFile(file.id)}
                        className="p-1 rounded-md hover:bg-muted transition-colors"
                        aria-label={`Remove ${file.file.name}`}
                      >
                        <X className="h-4 w-4 text-muted-foreground" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Error Message */}
            {error && (
              <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                <p className="text-sm text-destructive">{error}</p>
              </div>
            )}

            {/* Upload Button */}
            <Button
              onClick={handleUploadMore}
              disabled={pendingFiles.length === 0 || isUploading}
              className="w-full"
            >
              {isUploading ? (
                <>
                  <Spinner className="mr-2 h-4 w-4" />
                  Uploading...
                </>
              ) : (
                'Upload files'
              )}
            </Button>
          </div>
        ) : (
          <Button
            variant="outline"
            onClick={() => setShowAddFiles(true)}
            className="w-full"
          >
            <Plus className="mr-2 h-4 w-4" />
            Add additional files
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
