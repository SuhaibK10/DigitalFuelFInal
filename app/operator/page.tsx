'use client'

import { useState, useEffect, useRef } from 'react'
import { createClient, FuelToken } from '@/lib/supabase'
import { formatCurrency, formatQuantity, formatDateTime, getTimeRemaining, isExpired } from '@/lib/utils'
import { QrCode, CheckCircle, XCircle, Fuel, User, Car, Clock, LogOut, Camera, X, History } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export default function OperatorPage() {
  const [user, setUser] = useState<any>(null)
  const [scanning, setScanning] = useState(false)
  const [manualCode, setManualCode] = useState('')
  const [scannedToken, setScannedToken] = useState<FuelToken | null>(null)
  const [scanResult, setScanResult] = useState<'success' | 'error' | null>(null)
  const [scanMessage, setScanMessage] = useState('')
  const [processing, setProcessing] = useState(false)
  const [recentScans, setRecentScans] = useState<any[]>([])
  const videoRef = useRef<HTMLVideoElement>(null)
  const scannerRef = useRef<any>(null)

  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    // Check for demo user
    const demoUser = localStorage.getItem('demo_user')
    if (demoUser) {
      setUser(JSON.parse(demoUser))
    } else {
      // Check Supabase auth
      supabase.auth.getUser().then(({ data }) => {
        if (!data.user) {
          router.push('/login')
        } else {
          supabase
            .from('profiles')
            .select('*')
            .eq('id', data.user.id)
            .single()
            .then(({ data: profile }) => setUser(profile))
        }
      })
    }
    
    fetchRecentScans()
  }, [])

  async function fetchRecentScans() {
    const { data } = await supabase
      .from('fuel_tokens')
      .select(`
        *,
        fuel_types (*),
        token_orders (*)
      `)
      .eq('status', 'used')
      .order('used_at', { ascending: false })
      .limit(5)

    if (data) setRecentScans(data)
  }

  async function startScanner() {
    setScanning(true)
    setScanResult(null)
    setScannedToken(null)

    try {
      // Dynamic import for html5-qrcode
      const { Html5Qrcode } = await import('html5-qrcode')
      
      const scanner = new Html5Qrcode('qr-reader')
      scannerRef.current = scanner

      await scanner.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
        },
        (decodedText) => {
          handleScan(decodedText)
          stopScanner()
        },
        (error) => {
          // Ignore scanning errors
        }
      )
    } catch (err) {
      console.error('Scanner error:', err)
      setScanResult('error')
      setScanMessage('Camera access denied or not available')
      setScanning(false)
    }
  }

  async function stopScanner() {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop()
        scannerRef.current = null
      } catch (err) {
        console.error('Stop scanner error:', err)
      }
    }
    setScanning(false)
  }

  async function handleScan(code: string) {
    setProcessing(true)
    setScanResult(null)
    setScanMessage('')

    try {
      // Fetch token
      const { data: token, error } = await supabase
        .from('fuel_tokens')
        .select(`
          *,
          fuel_types (*),
          token_orders (*)
        `)
        .eq('token_code', code.trim())
        .single()

      if (error || !token) {
        setScanResult('error')
        setScanMessage('Token not found')
        return
      }

      // Validate token
      if (token.status === 'used') {
        setScanResult('error')
        setScanMessage(`Token already used at ${formatDateTime(token.used_at)}`)
        setScannedToken(token)
        return
      }

      if (token.status === 'expired' || isExpired(token.expires_at)) {
        setScanResult('error')
        setScanMessage('Token has expired')
        setScannedToken(token)
        return
      }

      if (token.status === 'cancelled') {
        setScanResult('error')
        setScanMessage('Token was cancelled')
        return
      }

      // Valid token!
      setScanResult('success')
      setScanMessage('Token verified successfully!')
      setScannedToken(token)

    } catch (err: any) {
      setScanResult('error')
      setScanMessage(err.message || 'Verification failed')
    } finally {
      setProcessing(false)
    }
  }

  async function handleManualEntry() {
    if (!manualCode.trim()) return
    await handleScan(manualCode.trim())
    setManualCode('')
  }

  async function markFuelDispensed() {
    if (!scannedToken) return

    setProcessing(true)
    try {
      const { error } = await supabase
        .from('fuel_tokens')
        .update({
          status: 'used',
          used_at: new Date().toISOString(),
          used_by: user?.id || null,
        })
        .eq('id', scannedToken.id)

      if (error) throw error

      // Log the scan
      await supabase.from('scan_logs').insert({
        token_id: scannedToken.id,
        scanned_by: user?.id || null,
        scan_result: 'success',
      })

      setScanMessage('✅ Fuel dispensed successfully!')
      setScannedToken({ ...scannedToken, status: 'used', used_at: new Date().toISOString() })
      fetchRecentScans()

    } catch (err: any) {
      setScanMessage('Error: ' + err.message)
    } finally {
      setProcessing(false)
    }
  }

  function resetScanner() {
    setScannedToken(null)
    setScanResult(null)
    setScanMessage('')
    setManualCode('')
  }

  function handleLogout() {
    localStorage.removeItem('demo_user')
    supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-orange-500 rounded-xl flex items-center justify-center">
              <Fuel className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-gray-800">Operator Panel</h1>
              <p className="text-xs text-gray-500">{user?.name || 'Loading...'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/readings"
              className="px-3 py-2 text-sm text-gray-600 hover:text-gray-800"
            >
              Readings
            </Link>
            <Link
              href="/dashboard"
              className="px-3 py-2 text-sm text-gray-600 hover:text-gray-800"
            >
              Dashboard
            </Link>
            <button
              onClick={handleLogout}
              className="p-2 text-gray-500 hover:text-red-600 transition-colors"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 max-w-lg">
        {/* Scanner Section */}
        <div className="bg-white rounded-2xl shadow-lg p-6 mb-6">
          <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <QrCode className="w-5 h-5 text-orange-500" />
            Scan Token QR
          </h2>

          {scanning ? (
            <div className="relative">
              <div id="qr-reader" className="rounded-xl overflow-hidden"></div>
              <button
                onClick={stopScanner}
                className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          ) : scannedToken ? (
            // Show scanned token details
            <div className="space-y-4">
              {/* Status Banner */}
              <div className={`p-4 rounded-xl flex items-center gap-3 ${
                scanResult === 'success' && scannedToken.status === 'paid' 
                  ? 'bg-green-100' 
                  : 'bg-red-100'
              }`}>
                {scanResult === 'success' && scannedToken.status === 'paid' ? (
                  <CheckCircle className="w-6 h-6 text-green-600" />
                ) : (
                  <XCircle className="w-6 h-6 text-red-600" />
                )}
                <div>
                  <p className={`font-semibold ${
                    scanResult === 'success' && scannedToken.status === 'paid'
                      ? 'text-green-800'
                      : 'text-red-800'
                  }`}>
                    {scanMessage}
                  </p>
                </div>
              </div>

              {/* Token Details */}
              <div className="border-2 border-gray-200 rounded-xl p-4 space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-500">Token</span>
                  <span className="font-mono font-semibold">{scannedToken.token_code}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Fuel</span>
                  <span className="font-semibold flex items-center gap-2">
                    <Fuel className={`w-4 h-4 ${
                      scannedToken.fuel_types?.code === 'PET' ? 'text-orange-500' : 'text-green-500'
                    }`} />
                    {scannedToken.fuel_types?.name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Quantity</span>
                  <span className="font-semibold text-lg">{formatQuantity(scannedToken.quantity)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Amount</span>
                  <span className="font-semibold text-orange-600">{formatCurrency(scannedToken.amount)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-500">Customer</span>
                  <span className="font-semibold flex items-center gap-1">
                    <User className="w-4 h-4" />
                    {scannedToken.token_orders?.customer_name}
                  </span>
                </div>
                {scannedToken.token_orders?.vehicle_number && (
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500">Vehicle</span>
                    <span className="font-mono font-semibold flex items-center gap-1">
                      <Car className="w-4 h-4" />
                      {scannedToken.token_orders.vehicle_number}
                    </span>
                  </div>
                )}
                {scannedToken.status === 'paid' && (
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500">Expires</span>
                    <span className="text-sm flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      {getTimeRemaining(scannedToken.expires_at)}
                    </span>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3">
                <button
                  onClick={resetScanner}
                  className="flex-1 py-3 border-2 border-gray-200 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition-colors"
                >
                  Scan Another
                </button>
                {scannedToken.status === 'paid' && (
                  <button
                    onClick={markFuelDispensed}
                    disabled={processing}
                    className="flex-1 py-3 bg-green-500 hover:bg-green-600 disabled:bg-gray-300 text-white font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
                  >
                    {processing ? (
                      <div className="spinner"></div>
                    ) : (
                      <>
                        <CheckCircle className="w-5 h-5" />
                        Dispense Fuel
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          ) : (
            // Initial state - show scanner button
            <div className="space-y-4">
              <button
                onClick={startScanner}
                className="w-full py-16 border-2 border-dashed border-orange-300 rounded-xl hover:border-orange-500 hover:bg-orange-50 transition-colors flex flex-col items-center justify-center gap-3"
              >
                <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center">
                  <Camera className="w-8 h-8 text-orange-500" />
                </div>
                <span className="font-semibold text-gray-700">Tap to Scan QR Code</span>
              </button>

              {/* Manual Entry */}
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200"></div>
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-2 bg-white text-gray-500">or enter manually</span>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                  placeholder="TKN-XXXXXXXX-XXXXX"
                  className="flex-1 px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-orange-500 focus:outline-none font-mono"
                />
                <button
                  onClick={handleManualEntry}
                  disabled={!manualCode.trim() || processing}
                  className="px-6 py-3 bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white font-semibold rounded-xl transition-colors"
                >
                  Verify
                </button>
              </div>

              {scanResult === 'error' && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3">
                  <XCircle className="w-5 h-5 text-red-500" />
                  <span className="text-red-700">{scanMessage}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Recent Scans */}
        <div className="bg-white rounded-2xl shadow-lg p-6">
          <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <History className="w-5 h-5 text-gray-500" />
            Recent Dispensed
          </h2>

          {recentScans.length === 0 ? (
            <p className="text-center text-gray-500 py-8">No recent scans</p>
          ) : (
            <div className="space-y-3">
              {recentScans.map((token) => (
                <div
                  key={token.id}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-xl"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                      token.fuel_types?.code === 'PET' ? 'bg-orange-100' : 'bg-green-100'
                    }`}>
                      <Fuel className={`w-5 h-5 ${
                        token.fuel_types?.code === 'PET' ? 'text-orange-500' : 'text-green-500'
                      }`} />
                    </div>
                    <div>
                      <p className="font-semibold text-gray-800">
                        {token.token_orders?.customer_name}
                      </p>
                      <p className="text-sm text-gray-500">
                        {formatQuantity(token.quantity)} • {formatCurrency(token.amount)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center px-2 py-1 bg-gray-200 text-gray-700 text-xs font-medium rounded">
                      <CheckCircle className="w-3 h-3 mr-1" />
                      Done
                    </span>
                    <p className="text-xs text-gray-500 mt-1">
                      {token.used_at ? formatDateTime(token.used_at) : '-'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
