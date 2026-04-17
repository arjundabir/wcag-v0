import { Storage } from '@google-cloud/storage'
import { NextRequest, NextResponse } from 'next/server'

const BUCKET_NAME = 'cowork-test-1'

function getStorageClient() {
  const clientEmail = process.env.GCP_CLIENT_EMAIL
  let privateKey = process.env.GCP_PRIVATE_KEY

  if (!clientEmail || !privateKey) {
    throw new Error('Missing GCP credentials')
  }

  // Handle the case where \n is stored as literal characters (common in env vars)
  privateKey = privateKey.split('\\n').join('\n').trim()

  return new Storage({
    credentials: {
      client_email: clientEmail,
      private_key: privateKey,
    },
  })
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const files = formData.getAll('files') as File[]
    const email = formData.get('email') as string

    if (!files || files.length === 0) {
      return NextResponse.json(
        { error: 'No files provided' },
        { status: 400 }
      )
    }

    if (!email) {
      return NextResponse.json(
        { error: 'Email is required' },
        { status: 400 }
      )
    }

    const storage = getStorageClient()
    const bucket = storage.bucket(BUCKET_NAME)

    const uploadedFiles = await Promise.all(
      files.map(async (file) => {
        const buffer = Buffer.from(await file.arrayBuffer())

        const blob = bucket.file(file.name)
        await blob.save(buffer, {
          contentType: file.type,
          metadata: {
            metadata: {
              uploaderEmail: email,
              uploadedAt: new Date().toISOString(),
            },
          },
        })

        return {
          originalName: file.name,
          uploadedName: file.name,
          publicUrl: `https://storage.googleapis.com/${BUCKET_NAME}/${file.name}`,
        }
      })
    )

    return NextResponse.json({ files: uploadedFiles })
  } catch (error) {
    console.error('Upload error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Upload failed' },
      { status: 500 }
    )
  }
}
