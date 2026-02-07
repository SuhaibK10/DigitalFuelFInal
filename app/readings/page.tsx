'use client'

import { useState, useEffect } from 'react'
import { createClient, Tank, DipReading } from '@/lib/supabase'
import { formatDate, formatCurrency } from '@/lib/utils'
import { Fuel, Save, ArrowLeft, CheckCircle, AlertCircle, Calculator } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export default function ReadingsPage() {
  const [user, setUser] = useState<any>(null)
  const [tanks, setTanks] = useState<Tank[]>([])
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0])
  const [readings, setReadings] = useState<Record<number, Partial<DipReading>>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })

  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    const demoUser = localStorage.getItem('demo_user')
    if (demoUser) {
      setUser(JSON.parse(demoUser))
    }
    fetchTanks()
  }, [])

  useEffect(() => {
    if (tanks.length > 0) {
      fetchReadings()
    }
  }, [tanks, selectedDate])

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
      // Initialize readings state
      const initial: Record<number, Partial<DipReading>> = {}
      data.forEach((tank) => {
        initial[tank.id] = {
          tank_id: tank.id,
          opening_dip: undefined,
          closing_dip: undefined,
          opening_totalizer: undefined,
          closing_totalizer: undefined,
          purchase_qty: 0,
        }
      })
      setReadings(initial)
    }
    setLoading(false)
  }

  async function fetchReadings() {
    const { data } = await supabase
      .from('dip_readings')
      .select('*')
      .eq('reading_date', selectedDate)

    if (data && data.length > 0) {
      const readingsMap: Record<number, Partial<DipReading>> = {}
      data.forEach((reading) => {
        readingsMap[reading.tank_id] = reading
      })
      setReadings((prev) => ({ ...prev, ...readingsMap }))
    }
  }

  function updateReading(tankId: number, field: string, value: number | undefined) {
    setReadings((prev) => ({
      ...prev,
      [tankId]: {
        ...prev[tankId],
        [field]: value,
      },
    }))
  }

  function calculateSales(tankId: number) {
    const reading = readings[tankId]
    if (!reading) return null

    const { opening_dip, closing_dip, opening_totalizer, closing_totalizer, purchase_qty = 0 } = reading

    if (opening_dip !== undefined && closing_dip !== undefined) {
      const dipSales = opening_dip + purchase_qty - closing_dip
      const tank = tanks.find((t) => t.id === tankId)
      const totalizerSales = (closing_totalizer && opening_totalizer) 
        ? closing_totalizer - opening_totalizer 
        : null

      return {
        dipSales: dipSales.toFixed(2),
        totalizerSales: totalizerSales?.toFixed(2) || '-',
        difference: totalizerSales ? (dipSales - totalizerSales).toFixed(2) : '-',
        revenue: tank?.fuel_types 
          ? formatCurrency((totalizerSales || dipSales) * tank.fuel_types.price)
          : '-',
      }
    }
    return null
  }

  async function saveReadings() {
    setSaving(true)
    setMessage({ type: '', text: '' })

    try {
      for (const tankId of Object.keys(readings)) {
        const reading = readings[Number(tankId)]
        if (!reading.opening_dip && !reading.closing_dip) continue

        const { data: existing } = await supabase
          .from('dip_readings')
          .select('id')
          .eq('tank_id', Number(tankId))
          .eq('reading_date', selectedDate)
          .single()

        if (existing) {
          // Update existing
          await supabase
            .from('dip_readings')
            .update({
              opening_dip: reading.opening_dip,
              closing_dip: reading.closing_dip,
              opening_totalizer: reading.opening_totalizer,
              closing_totalizer: reading.closing_totalizer,
              purchase_qty: reading.purchase_qty || 0,
              status: 'submitted',
            })
            .eq('id', existing.id)
        } else {
          // Insert new
          await supabase.from('dip_readings').insert({
            tank_id: Number(tankId),
            reading_date: selectedDate,
            opening_dip: reading.opening_dip,
            closing_dip: reading.closing_dip,
            opening_totalizer: reading.opening_totalizer,
            closing_totalizer: reading.closing_totalizer,
            purchase_qty: reading.purchase_qty || 0,
            entered_by: user?.id || null,
            status: 'submitted',
          })
        }

        // Update tank current stock
        if (reading.closing_dip !== undefined) {
          await supabase
            .from('tanks')
            .update({ current_stock: reading.closing_dip })
            .eq('id', Number(tankId))
        }
      }

      setMessage({ type: 'success', text: 'Readings saved successfully!' })
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to save readings' })
    } finally {
      setSaving(false)
    }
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
            <Link href="/operator" className="p-2 hover:bg-gray-100 rounded-lg">
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="font-bold text-gray-800">Daily Readings</h1>
              <p className="text-xs text-gray-500">Dip & Totalizer Entry</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              max={new Date().toISOString().split('T')[0]}
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm"
            />
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 max-w-4xl">
        {/* Message */}
        {message.text && (
          <div className={`mb-6 p-4 rounded-xl flex items-center gap-3 ${
            message.type === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
          }`}>
            {message.type === 'success' ? (
              <CheckCircle className="w-5 h-5" />
            ) : (
              <AlertCircle className="w-5 h-5" />
            )}
            {message.text}
          </div>
        )}

        {/* Date Display */}
        <div className="mb-6 text-center">
          <p className="text-sm text-gray-500">Entering readings for</p>
          <p className="text-xl font-bold text-gray-800">{formatDate(selectedDate)}</p>
        </div>

        {/* Tank Readings */}
        <div className="space-y-6">
          {tanks.map((tank) => {
            const fuelType = tank.fuel_types
            const sales = calculateSales(tank.id)

            return (
              <div key={tank.id} className="bg-white rounded-2xl shadow-lg overflow-hidden">
                {/* Tank Header */}
                <div className={`px-6 py-4 ${
                  fuelType?.code === 'PET' ? 'bg-orange-500' : 'bg-green-500'
                }`}>
                  <div className="flex items-center gap-3 text-white">
                    <Fuel className="w-6 h-6" />
                    <div>
                      <h3 className="font-bold text-lg">{tank.tank_number}</h3>
                      <p className="text-sm opacity-90">
                        {fuelType?.name} • Capacity: {tank.capacity.toLocaleString()} L
                      </p>
                    </div>
                  </div>
                </div>

                {/* Inputs */}
                <div className="p-6">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    {/* Opening Dip */}
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">
                        Opening Dip (L)
                      </label>
                      <input
                        type="number"
                        value={readings[tank.id]?.opening_dip || ''}
                        onChange={(e) => updateReading(tank.id, 'opening_dip', e.target.value ? Number(e.target.value) : undefined)}
                        className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-orange-500 focus:outline-none"
                        placeholder="0"
                      />
                    </div>

                    {/* Closing Dip */}
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">
                        Closing Dip Value(L)
                      </label>
                      <input
                        type="number"
                        value={readings[tank.id]?.closing_dip || ''}
                        onChange={(e) => updateReading(tank.id, 'closing_dip', e.target.value ? Number(e.target.value) : undefined)}
                        className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-orange-500 focus:outline-none"
                        placeholder="0"
                      />
                    </div>

                    {/* Opening Totalizer */}
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">
                        Opening Totalizer Value (L)
                      </label>
                      <input
                        type="number"
                        value={readings[tank.id]?.opening_totalizer || ''}
                        onChange={(e) => updateReading(tank.id, 'opening_totalizer', e.target.value ? Number(e.target.value) : undefined)}
                        className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-orange-500 focus:outline-none"
                        placeholder="0"
                      />
                    </div>

                    {/* Closing Totalizer */}
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">
                        Closing Totalizer Value (L)
                      </label>
                      <input
                        type="number"
                        value={readings[tank.id]?.closing_totalizer || ''}
                        onChange={(e) => updateReading(tank.id, 'closing_totalizer', e.target.value ? Number(e.target.value) : undefined)}
                        className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-orange-500 focus:outline-none"
                        placeholder="0"
                      />
                    </div>
                  </div>

                  {/* Purchase Entry */}
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-600 mb-1">
                      Purchase/Refill (L) - If tanker arrived
                    </label>
                    <input
                      type="number"
                      value={readings[tank.id]?.purchase_qty || ''}
                      onChange={(e) => updateReading(tank.id, 'purchase_qty', e.target.value ? Number(e.target.value) : 0)}
                      className="w-full md:w-1/2 px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-orange-500 focus:outline-none"
                      placeholder="0"
                    />
                  </div>

                  {/* Auto Calculated */}
                  {sales && (
                    <div className="bg-gray-50 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <Calculator className="w-4 h-4 text-gray-500" />
                        <span className="text-sm font-medium text-gray-600">Auto Calculated</span>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div>
                          <p className="text-xs text-gray-500">Dip Sales</p>
                          <p className="text-lg font-bold text-gray-800">{sales.dipSales} L</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Totalizer Sales</p>
                          <p className="text-lg font-bold text-gray-800">{sales.totalizerSales} L</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Difference</p>
                          <p className={`text-lg font-bold ${
                            sales.difference !== '-' && Number(sales.difference) > 10
                              ? 'text-red-600'
                              : 'text-gray-800'
                          }`}>
                            {sales.difference} L
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Revenue</p>
                          <p className="text-lg font-bold text-green-600">{sales.revenue}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Save Button */}
        <div className="mt-6 sticky bottom-4">
          <button
            onClick={saveReadings}
            disabled={saving}
            className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white font-bold py-4 rounded-xl shadow-lg transition-colors flex items-center justify-center gap-2"
          >
            {saving ? (
              <div className="spinner"></div>
            ) : (
              <>
                <Save className="w-5 h-5" />
                Save Readings
              </>
            )}
          </button>
        </div>
      </main>
    </div>
  )
}
