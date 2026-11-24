import { supabase, TABLES } from './supabaseClient'

/**
 * MKP Group | MSR_DASHBOARD_P2 Realtime WebSocket Service
 * 
 * Manages live WebSocket subscriptions for MSR metrics, sales transactions,
 * and system broadcast channels across distributed field teams.
 */

/**
 * Subscribe to Postgres table change events (INSERT, UPDATE, DELETE)
 * @param {string} table - Table name
 * @param {string} event - '*', 'INSERT', 'UPDATE', 'DELETE'
 * @param {Function} onEvent - Callback received when row changes
 * @param {string} [filter] - Optional filter string, e.g. 'division=eq.SLCV'
 */
export function subscribeToTableChanges(table, event = '*', onEvent, filter = null) {
  const channelName = `realtime_${table}_${Date.now()}`
  const channelConfig = {
    event,
    schema: 'public',
    table,
  }

  if (filter) {
    channelConfig.filter = filter
  }

  const channel = supabase
    .channel(channelName)
    .on('postgres_changes', channelConfig, (payload) => {
      if (typeof onEvent === 'function') {
        onEvent(payload)
      }
    })
    .subscribe((status, err) => {
      if (status === 'SUBSCRIBED') {
        // Channel active
      }
      if (status === 'CHANNEL_ERROR') {
        console.warn(`[RealtimeService] Channel error for ${table}:`, err)
      }
    })

  return {
    channel,
    unsubscribe: () => {
      supabase.removeChannel(channel)
    },
  }
}

/**
 * Subscribe specifically to MSR Monthly Reports updates
 */
export function subscribeToMSRReports(callback) {
  return subscribeToTableChanges(TABLES.MSR_MONTHLY_REPORTS, '*', callback)
}

/**
 * Subscribe specifically to MSR Ingested Transactions
 */
export function subscribeToMSRTransactions(callback) {
  return subscribeToTableChanges(TABLES.MSR_SALES_TRANSACTIONS, 'INSERT', callback)
}

/**
 * Broadcast custom event to team channel
 */
export function createTeamBroadcastChannel(room = 'msr-operations', onMessage) {
  const channel = supabase.channel(`broadcast_${room}`, {
    config: { broadcast: { ack: true } },
  })

  channel
    .on('broadcast', { event: 'msr_alert' }, (event) => {
      if (onMessage) onMessage(event.payload)
    })
    .subscribe()

  return {
    sendAlert: async (payload) => {
      return channel.send({
        type: 'broadcast',
        event: 'msr_alert',
        payload: {
          ...payload,
          timestamp: new Date().toISOString(),
        },
      })
    },
    unsubscribe: () => {
      supabase.removeChannel(channel)
    },
  }
}
