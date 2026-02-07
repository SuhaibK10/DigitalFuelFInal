'use client'

import { useState, useEffect, useRef } from 'react'
import { createClient, FuelToken } from '@/lib/supabase'
import { formatCurrency, formatQuantity, formatDateTime, getTimeRemaining, isExpired } from '@/lib/utils'
import { Fuel, Clock, CheckCircle, XCircle, Download, ArrowLeft, RefreshCw } from 'lucide-react'
import Link from 'next/link'
import QRCode from 'qrcode'

export default function TokenPage({ params }: { params: { code: string } }) {
  const [token, setToken] = useState<FuelToken | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [qrDataUrl, setQrDataUrl] = useState<string>('')
  const [timeRemaining, setTimeRemaining] = useState<string>('')
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const supabase = createClient()

  useEffect(() => {
    fetchToken()
  }, [params.code])

  useEffect(() => {
    if (token && token.status === 'paid') {
      const interval = setInterval(() => {
        setTimeRemaining(getTimeRemaining(token.expires_at))
        
        // Check if expired
        if (isExpired(token.expires_at)) {
          // Update status to expired
          supabase
            .from('fuel_tokens')
            .update({ status: 'expired' })
            .eq('id', token.id)
            .then(() => fetchToken())
        }
      }, 1000)
      return () => clearInterval(interval)
    }
  }, [token])

  async function fetchToken() {
    setLoading(true)
    const { data, error } = await supabase
      .from('fuel_tokens')
      .select(`
        *,
        fuel_types (*),
        token_orders (*)
      `)
      .eq('token_code', params.code)
      .single()

    if (error) {
      setError('Token not found')
    } else {
      setToken(data)
      generateQR(data.token_code)
    }
    setLoading(false)
  }

  async function generateQR(code: string) {
    try {
      const url = await QRCode.toDataURL(code, {
        width: 256,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#ffffff',
        },
      })
      setQrDataUrl(url)
    } catch (err) {
      console.error('QR generation failed:', err)
    }
  }

  function downloadQR() {
    if (!qrDataUrl || !token) return
    
    const link = document.createElement('a')
    link.download = `fuel-token-${token.token_code}.png`
    link.href = qrDataUrl
    link.click()
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="spinner"></div>
      </div>
    )
  }

  if (error || !token) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 text-center max-w-md">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <XCircle className="w-8 h-8 text-red-600" />
          </div>
          <h1 className="text-xl font-bold text-gray-800 mb-2">Token Not Found</h1>
          <p className="text-gray-600 mb-6">This token doesn't exist or has been removed.</p>
          <Link 
            href="/"
            className="inline-flex items-center gap-2 text-orange-600 hover:text-orange-700 font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            Buy New Token
          </Link>
        </div>
      </div>
    )
  }

  const statusConfig = {
    paid: { color: 'green', icon: Clock, label: 'Ready to Use', bg: 'bg-green-100', text: 'text-green-800' },
    used: { color: 'gray', icon: CheckCircle, label: 'Already Used', bg: 'bg-gray-100', text: 'text-gray-800' },
    expired: { color: 'red', icon: XCircle, label: 'Expired', bg: 'bg-red-100', text: 'text-red-800' },
    cancelled: { color: 'red', icon: XCircle, label: 'Cancelled', bg: 'bg-red-100', text: 'text-red-800' },
  }

  const status = statusConfig[token.status] || statusConfig.paid
  const StatusIcon = status.icon
  const fuelType = token.fuel_types
  const order = token.token_orders

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-50 to-white">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="container mx-auto px-4 py-4">
          <Link 
            href="/"
            className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-800"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-md">
        {/* Status Banner */}
        <div className={`${status.bg} rounded-2xl p-4 mb-6 flex items-center gap-3`}>
          <StatusIcon className={`w-6 h-6 ${status.text}`} />
          <div>
            <p className={`font-semibold ${status.text}`}>{status.label}</p>
            {token.status === 'paid' && (
              <p className="text-sm text-gray-600">{timeRemaining}</p>
            )}
            {token.status === 'used' && token.used_at && (
              <p className="text-sm text-gray-600">Used at {formatDateTime(token.used_at)}</p>
            )}
          </div>
          <button 
            onClick={fetchToken}
            className="ml-auto p-2 hover:bg-white/50 rounded-lg transition-colors"
          >
            <RefreshCw className="w-4 h-4 text-gray-600" />
          </button>
        </div>

        {/* QR Code Card */}
        <div className="bg-white rounded-2xl shadow-lg p-6 mb-6">
          {token.status === 'paid' && qrDataUrl ? (
            <div className="text-center">
              <p className="text-gray-600 mb-4">Show this QR at the pump</p>
              <div className="inline-block p-4 bg-white border-4 border-orange-200 rounded-2xl">
                <img src={qrDataUrl} alt="QR Code" className="w-48 h-48" />
              </div>
              <button
                onClick={downloadQR}
                className="mt-4 inline-flex items-center gap-2 text-orange-600 hover:text-orange-700 font-medium"
              >
                <Download className="w-4 h-4" />
                Download QR
              </button>
            </div>
          ) : (
            <div className="text-center py-8">
              <div className="w-48 h-48 mx-auto bg-gray-100 rounded-2xl flex items-center justify-center">
                <XCircle className="w-16 h-16 text-gray-400" />
              </div>
              <p className="mt-4 text-gray-500">QR code not available</p>
            </div>
          )}
        </div>

        {/* Token Details */}
        <div className="bg-white rounded-2xl shadow-lg p-6">
          <h2 className="font-semibold text-gray-800 mb-4">Token Details</h2>
          
          <div className="space-y-4">
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">Token Code</span>
              <span className="font-mono font-semibold text-gray-800">{token.token_code}</span>
            </div>
            
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">Fuel Type</span>
              <span className="font-semibold text-gray-800 flex items-center gap-2">
                <div className={`w-6 h-6 rounded flex items-center justify-center ${
                  fuelType?.code === 'PET' ? 'bg-orange-100' : 'bg-green-100'
                }`}>
                  <Fuel className={`w-3 h-3 ${
                    fuelType?.code === 'PET' ? 'text-orange-600' : 'text-green-600'
                  }`} />
                </div>
                {fuelType?.name}
              </span>
            </div>
            
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">Quantity</span>
              <span className="font-semibold text-gray-800">{formatQuantity(token.quantity)}</span>
            </div>
            
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">Amount Paid</span>
              <span className="font-semibold text-orange-600">{formatCurrency(token.amount)}</span>
            </div>
            
            {order && (
              <>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="text-gray-600">Customer</span>
                  <span className="font-semibold text-gray-800">{order.customer_name}</span>
                </div>
                
                {order.vehicle_number && (
                  <div className="flex justify-between items-center py-2 border-b border-gray-100">
                    <span className="text-gray-600">Vehicle</span>
                    <span className="font-mono font-semibold text-gray-800">{order.vehicle_number}</span>
                  </div>
                )}
              </>
            )}
            
            <div className="flex justify-between items-center py-2">
              <span className="text-gray-600">Created</span>
              <span className="text-gray-800">{formatDateTime(token.created_at)}</span>
            </div>
          </div>
        </div>

        {/* Buy Another */}
        <div className="mt-6 text-center">
          <Link 
            href="/"
            className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-semibold px-6 py-3 rounded-xl transition-colors"
          >
            <Fuel className="w-5 h-5" />
            Buy Another Token
          </Link>
        </div>
      </main>
    </div>
  )
}
