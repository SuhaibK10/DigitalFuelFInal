'use client'

import { useState, useEffect } from 'react'
import { createClient, Tank, FuelToken } from '@/lib/supabase'
import { formatCurrency, formatQuantity, formatDateTime, formatDate } from '@/lib/utils'
import { Fuel, TrendingUp, QrCode, AlertTriangle, Users, LogOut, RefreshCw, CheckCircle, Clock, XCircle } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export default function DashboardPage() {
  const [user, setUser] = useState<any>(null)
  const [stats, setStats] = useState({
    totalStock: 0,
    todaySales: 0,
    todayRevenue: 0,
    activeTokens: 0,
    usedTokens: 0,
    expiredTokens: 0,
    tokenRevenue: 0,
  })
  const [tanks, setTanks] = useState<Tank[]>([])
  const [recentTokens, setRecentTokens] = useState<FuelToken[]>([])
  const [loading, setLoading] = useState(true)

  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    const demoUser = localStorage.getItem('demo_user')
    if (demoUser) {
      setUser(JSON.parse(demoUser))
    } else {
      supabase.auth.getUser().then(({ data }) => {
        if (!data.user) {
          router.push('/login')
        }
      })
    }
    fetchData()
  }, [])

  async function fetchData() {
    setLoading(true)
    await Promise.all([
      fetchTanks(),
      fetchTokenStats(),
      fetchRecentTokens(),
    ])
    setLoading(false)
  }

  async function fetchTanks() {
    const { data } = await supabase
      .from('tanks')
      .select(`
        *,
        fuel_types (*)
      `)
      .eq('is_active', true)
      .order('tank_number')

    if (data) {
      setTanks(data)
      const totalStock = data.reduce((sum, tank) => sum + (tank.current_stock || 0), 0)
      setStats((prev) => ({ ...prev, totalStock }))
    }
  }

  async function fetchTokenStats() {
    const today = new Date().toISOString().split('T')[0]

    // Get all tokens created today
    const { data: todayTokens } = await supabase
      .from('fuel_tokens')
      .select('*')
      .gte('created_at', today)

    if (todayTokens) {
      const activeTokens = todayTokens.filter((t) => t.status === 'paid').length
      const usedTokens = todayTokens.filter((t) => t.status === 'used').length
      const expiredTokens = todayTokens.filter((t) => t.status === 'expired').length
      const tokenRevenue = todayTokens
        .filter((t) => t.status === 'used')
        .reduce((sum, t) => sum + t.amount, 0)

      setStats((prev) => ({
        ...prev,
        activeTokens,
        usedTokens,
        expiredTokens,
        tokenRevenue,
        todayRevenue: tokenRevenue,
      }))
    }
  }

  async function fetchRecentTokens() {
    const { data } = await supabase
      .from('fuel_tokens')
      .select(`
        *,
        fuel_types (*),
        token_orders (*)
      `)
      .order('created_at', { ascending: false })
      .limit(10)

    if (data) setRecentTokens(data)
  }

  function handleLogout() {
    localStorage.removeItem('demo_user')
    supabase.auth.signOut()
    router.push('/login')
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="spinner"></div>
      </div>
    )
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
              <h1 className="font-bold text-gray-800">CAW AMU Petrol Pump Dashboard</h1>
              <p className="text-xs text-gray-500">{user?.name} • {user?.role}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchData}
              className="p-2 text-gray-500 hover:text-gray-700 transition-colors"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
            <Link
              href="/operator"
              className="px-3 py-2 text-sm text-gray-600 hover:text-gray-800"
            >
              Operator
            </Link>
            <Link
              href="/readings"
              className="px-3 py-2 text-sm text-gray-600 hover:text-gray-800"
            >
              Readings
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

      <main className="container mx-auto px-4 py-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {/* Total Stock */}
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <Fuel className="w-5 h-5 text-blue-600" />
              </div>
              <span className="text-sm text-gray-500">Total Stock</span>
            </div>
            <p className="text-2xl font-bold text-gray-800">
              {stats.totalStock.toLocaleString()} L
            </p>
          </div>

          {/* Today's Revenue */}
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-green-600" />
              </div>
              <span className="text-sm text-gray-500">Today Revenue</span>
            </div>
            <p className="text-2xl font-bold text-green-600">
              {formatCurrency(stats.todayRevenue)}
            </p>
          </div>

          {/* Active Tokens */}
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                <QrCode className="w-5 h-5 text-orange-600" />
              </div>
              <span className="text-sm text-gray-500">Active Tokens</span>
            </div>
            <p className="text-2xl font-bold text-orange-600">
              {stats.activeTokens}
            </p>
          </div>

          {/* Used Tokens */}
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-purple-600" />
              </div>
              <span className="text-sm text-gray-500">Used Today</span>
            </div>
            <p className="text-2xl font-bold text-purple-600">
              {stats.usedTokens}
            </p>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Tank Levels */}
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <Fuel className="w-5 h-5 text-gray-500" />
              Tank Stock Levels
            </h2>

            <div className="space-y-4">
              {tanks.map((tank) => {
                const percentage = tank.capacity > 0 
                  ? Math.round((tank.current_stock / tank.capacity) * 100)
                  : 0
                const isLow = percentage < 30

                return (
                  <div key={tank.id}>
                    <div className="flex justify-between items-center mb-1">
                      <div className="flex items-center gap-2">
                        <span className={`w-3 h-3 rounded-full ${
                          tank.fuel_types?.code === 'PET' ? 'bg-orange-500' : 'bg-green-500'
                        }`}></span>
                        <span className="font-medium text-gray-700">
                          {tank.tank_number} ({tank.fuel_types?.name})
                        </span>
                      </div>
                      <span className={`text-sm font-semibold ${
                        isLow ? 'text-red-600' : 'text-gray-600'
                      }`}>
                        {percentage}%
                      </span>
                    </div>
                    <div className="h-4 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isLow 
                            ? 'bg-red-500' 
                            : tank.fuel_types?.code === 'PET' 
                              ? 'bg-orange-500' 
                              : 'bg-green-500'
                        }`}
                        style={{ width: `${percentage}%` }}
                      ></div>
                    </div>
                    <div className="flex justify-between text-xs text-gray-500 mt-1">
                      <span>{tank.current_stock.toLocaleString()} L</span>
                      <span>/ {tank.capacity.toLocaleString()} L</span>
                    </div>
                    {isLow && (
                      <div className="flex items-center gap-1 mt-1 text-red-600 text-xs">
                        <AlertTriangle className="w-3 h-3" />
                        Low stock - Reorder needed
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Recent Tokens */}
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <QrCode className="w-5 h-5 text-gray-500" />
              Recent Tokens
            </h2>

            <div className="space-y-3 max-h-96 overflow-y-auto">
              {recentTokens.map((token) => (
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
                      <p className="font-medium text-gray-800 text-sm">
                        {token.token_orders?.customer_name || 'Customer'}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatQuantity(token.quantity)} • {formatCurrency(token.amount)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`inline-flex items-center px-2 py-1 text-xs font-medium rounded ${
                      token.status === 'paid' 
                        ? 'bg-green-100 text-green-700'
                        : token.status === 'used'
                          ? 'bg-gray-100 text-gray-700'
                          : 'bg-red-100 text-red-700'
                    }`}>
                      {token.status === 'paid' && <Clock className="w-3 h-3 mr-1" />}
                      {token.status === 'used' && <CheckCircle className="w-3 h-3 mr-1" />}
                      {token.status === 'expired' && <XCircle className="w-3 h-3 mr-1" />}
                      {token.status}
                    </span>
                    <p className="text-xs text-gray-500 mt-1">
                      {formatDateTime(token.created_at)}
                    </p>
                  </div>
                </div>
              ))}

              {recentTokens.length === 0 && (
                <p className="text-center text-gray-500 py-8">No tokens yet</p>
              )}
            </div>
          </div>
        </div>

        {/* Quick Stats Row */}
        <div className="mt-6 grid grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl p-6 text-white">
            <p className="text-orange-100 text-sm">Token Revenue Today</p>
            <p className="text-3xl font-bold mt-1">{formatCurrency(stats.tokenRevenue)}</p>
          </div>
          <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-2xl p-6 text-white">
            <p className="text-green-100 text-sm">Tokens Dispensed</p>
            <p className="text-3xl font-bold mt-1">{stats.usedTokens}</p>
          </div>
          <div className="bg-gradient-to-br from-red-500 to-red-600 rounded-2xl p-6 text-white">
            <p className="text-red-100 text-sm">Expired Tokens</p>
            <p className="text-3xl font-bold mt-1">{stats.expiredTokens}</p>
          </div>
        </div>

        {/* Info Banner */}
        <div className="mt-6 bg-blue-50 border border-blue-200 rounded-2xl p-6">
          <h3 className="font-semibold text-blue-800 mb-2">📊 Quick Info</h3>
          <ul className="text-sm text-blue-700 space-y-1">
            <li>• Tokens are valid for 60 minutes after purchase</li>
            <li>• Customers can buy tokens from the public portal</li>
            <li>• Operators scan QR codes to dispense fuel</li>
            <li>• Daily readings should be entered morning and evening</li>
          </ul>
        </div>
      </main>
    </div>
  )
}
