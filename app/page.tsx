'use client'

import { useState, useCallback, useEffect } from 'react'
import { EmailScreen } from '@/components/email-screen'
import { UploadScreen } from '@/components/upload-screen'
import { ProcessingScreen } from '@/components/processing-screen'

export interface FileItem {
  id: string
  file: File
  status: 'pending' | 'uploading' | 'complete' | 'error'
  uploadedData?: {
    originalName: string
    uploadedName: string
    publicUrl: string
  }
}

export interface ProcessingState {
  email: string
  files: { originalName: string; uploadedName: string; publicUrl: string }[]
  startedAt: number
}

const STORAGE_KEY = 'pdf-accessibility-processing'

export default function Home() {
  const [screen, setScreen] = useState<'email' | 'upload' | 'processing'>('email')
  const [email, setEmail] = useState('')
  const [files, setFiles] = useState<FileItem[]>([])
  const [processingState, setProcessingState] = useState<ProcessingState | null>(null)

  // Check localStorage on mount for existing processing state
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as ProcessingState
        setProcessingState(parsed)
        setEmail(parsed.email)
        setScreen('processing')
      } catch {
        localStorage.removeItem(STORAGE_KEY)
      }
    }
  }, [])

  const handleEmailSubmit = useCallback((submittedEmail: string) => {
    setEmail(submittedEmail)
    setScreen('upload')
  }, [])

  const handleUploadComplete = useCallback((uploadedFiles: ProcessingState['files']) => {
    const state: ProcessingState = {
      email,
      files: uploadedFiles,
      startedAt: Date.now(),
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    setProcessingState(state)
    setScreen('processing')
  }, [email])

  const handleAddFiles = useCallback((newFiles: ProcessingState['files']) => {
    setProcessingState((prev) => {
      if (!prev) return prev
      const updated: ProcessingState = {
        ...prev,
        files: [...prev.files, ...newFiles],
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      return updated
    })
  }, [])

  const handleStartOver = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY)
    setProcessingState(null)
    setFiles([])
    setEmail('')
    setScreen('email')
  }, [])

  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-2xl">
        {screen === 'email' && (
          <EmailScreen onSubmit={handleEmailSubmit} />
        )}
        {screen === 'upload' && (
          <UploadScreen
            email={email}
            files={files}
            setFiles={setFiles}
            onComplete={handleUploadComplete}
          />
        )}
        {screen === 'processing' && processingState && (
          <ProcessingScreen
            processingState={processingState}
            onAddFiles={handleAddFiles}
            onStartOver={handleStartOver}
          />
        )}
      </div>
    </main>
  )
}
