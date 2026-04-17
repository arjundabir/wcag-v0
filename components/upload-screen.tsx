'use client'

import { useCallback, useState, useRef } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Spinner } from '@/components/ui/spinner'
import { Upload, FileText, X, CheckCircle2, ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { FileItem } from '@/app/page'

interface UploadScreenProps {
  email: string
  files: FileItem[]
  setFiles: React.Dispatch<React.SetStateAction<FileItem[]>>
  onComplete: (files: { originalName: string; uploadedName: string; publicUrl: string }[]) => void
}

function getFileExtension(filename: string): string {
  const parts = filename.split('.')
  return parts.length > 1 ? parts.pop()?.toUpperCase() || '' : ''
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function UploadScreen({ email, files, setFiles, onComplete }: UploadScreenProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const addFiles = useCallback((newFiles: FileList | null) => {
    if (!newFiles) return
    setError(null)

    const fileItems: FileItem[] = Array.from(newFiles).map((file) => ({
      id: `${file.name}-${Date.now()}-${Math.random()}`,
      file,
      status: 'pending' as const,
    }))

    setFiles((prev) => [...prev, ...fileItems])
  }, [setFiles])

  const removeFile = useCallback((id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id))
  }, [setFiles])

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
    addFiles(e.dataTransfer.files)
  }, [addFiles])

  const handleClick = useCallback(() => {
    inputRef.current?.click()
  }, [])

  const handleMakeAccessible = useCallback(async () => {
    if (files.length === 0) return

    setIsUploading(true)
    setError(null)

    // Update all files to uploading status
    setFiles((prev) =>
      prev.map((f) => ({ ...f, status: 'uploading' as const }))
    )

    try {
      const formData = new FormData()
      files.forEach((f) => formData.append('files', f.file))
      formData.append('email', email)

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Upload failed')
      }

      const data = await response.json()

      // Update files with uploaded data and mark as complete
      setFiles((prev) =>
        prev.map((f, i) => ({
          ...f,
          status: 'complete' as const,
          uploadedData: data.files[i],
        }))
      )

      // Transition to processing screen
      onComplete(data.files)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
      setFiles((prev) =>
        prev.map((f) => ({ ...f, status: 'error' as const }))
      )
      setIsUploading(false)
    }
  }, [files, email, setFiles, onComplete])

  return (
    <Card className="rounded-xl shadow-lg border-border/50">
      <CardHeader className="text-center pb-2">
        <CardTitle className="text-2xl font-semibold tracking-tight">
          Upload your PDFs
        </CardTitle>
        <CardDescription className="text-muted-foreground">
          Upload one or more files to generate accessible versions and a WCAG accessibility report.
        </CardDescription>
        <p className="text-xs text-muted-foreground mt-1">
          Results will be sent to: <span className="font-medium">{email}</span>
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Drop Zone */}
        <div
          onClick={isUploading ? undefined : handleClick}
          onDragOver={isUploading ? undefined : handleDragOver}
          onDragLeave={isUploading ? undefined : handleDragLeave}
          onDrop={isUploading ? undefined : handleDrop}
          className={cn(
            'relative border-2 border-dashed rounded-xl p-12 text-center transition-all duration-200',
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
            onChange={(e) => addFiles(e.target.files)}
            className="hidden"
            disabled={isUploading}
          />
          <div className="flex flex-col items-center gap-3">
            <div className={cn(
              'p-3 rounded-full transition-colors',
              isDragging ? 'bg-primary/10' : 'bg-muted'
            )}>
              <Upload className={cn(
                'h-6 w-6 transition-colors',
                isDragging ? 'text-primary' : 'text-muted-foreground'
              )} />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">
                {isDragging ? 'Drop files here' : 'Drag and drop files here'}
              </p>
              <p className="text-xs text-muted-foreground">
                or click to browse
              </p>
            </div>
          </div>
        </div>

        {/* File List */}
        {files.length > 0 && (
          <div className="space-y-2">
            {files.map((file) => (
              <div
                key={file.id}
                className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 border border-border/50"
              >
                <div className="p-2 rounded-md bg-background">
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
                    onClick={(e) => {
                      e.stopPropagation()
                      removeFile(file.id)
                    }}
                    className="p-1 rounded-md hover:bg-background transition-colors"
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

        {/* Action Button */}
        <Button
          onClick={handleMakeAccessible}
          disabled={files.length === 0 || isUploading}
          className="w-full"
          size="lg"
        >
          {isUploading ? (
            <>
              <Spinner className="mr-2 h-4 w-4" />
              Uploading...
            </>
          ) : (
            'Make accessible'
          )}
        </Button>
      </CardContent>
    </Card>
  )
}
