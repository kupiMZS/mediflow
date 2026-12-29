import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'

import { useAuth } from '../context/AuthContext'

const ACK_TIMEOUT = 5000
const REFRESH_DELAY = 150
const REVALIDATION_INTERVAL = 30000

function getSocketUrl() {
  if (import.meta.env.VITE_SOCKET_URL) {
    return import.meta.env.VITE_SOCKET_URL
  }

  return new URL(
    import.meta.env.VITE_API_URL || '/api',
    window.location.origin
  ).origin
}

export default function useQueueRealtime(
  sessionId,
  onUpdate
) {
  const { token, logout } = useAuth()

  const [connection, setConnection] = useState({
    sessionId: null,
    status: 'idle',
  })

  useEffect(() => {
    if (!sessionId || !token) return

    let disposed = false
    let subscribed = false
    let subscribing = false
    let refreshTimer = null
    let connectionGeneration = 0

    const socket = io(getSocketUrl(), {
      auth: { token },
      autoConnect: false,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 5000,
    })

    function report(status) {
      if (disposed) return

      setConnection({
        sessionId,
        status,
      })
    }

    function scheduleRefresh() {
      if (disposed) return

      clearTimeout(refreshTimer)

      refreshTimer = setTimeout(() => {
        if (!disposed) {
          onUpdate()
        }
      }, REFRESH_DELAY)
    }

    function subscribe() {
      if (
        disposed ||
        !socket.connected ||
        subscribing
      ) {
        return
      }

      subscribing = true

      const requestGeneration = connectionGeneration
      const previouslySubscribed = subscribed

      socket.timeout(ACK_TIMEOUT).emit(
        'queue:subscribe',
        { sessionId },
        (error, response) => {
          if (
            disposed ||
            requestGeneration !== connectionGeneration
          ) {
            return
          }

          subscribing = false

          if (!socket.connected) return

          if (error) {
            subscribed = false
            report('unavailable')
            return
          }

          if (
            !response?.ok ||
            response.sessionId !== sessionId
          ) {
            subscribed = false

            report(
              response?.code === 'ROOM_ACCESS_DENIED'
                ? 'denied'
                : 'unavailable'
            )

            if (previouslySubscribed) {
              scheduleRefresh()
            }

            return
          }

          subscribed = true
          report('live')

          // Refresh after joining or rejoining the room
          // to recover events missed before subscription.
          if (!previouslySubscribed) {
            scheduleRefresh()
          }
        }
      )
    }

    socket.on('connect', () => {
      connectionGeneration++
      subscribed = false
      subscribing = false

      report('subscribing')
      subscribe()
    })

    socket.on('queue:updated', event => {
      if (
        !subscribed ||
        event?.sessionId !== sessionId
      ) {
        return
      }

      scheduleRefresh()
    })

    socket.on('disconnect', () => {
      connectionGeneration++

      subscribed = false
      subscribing = false

      clearTimeout(refreshTimer)

      report('offline')
    })

    socket.on('connect_error', () => {
      subscribed = false
      subscribing = false

      report('unavailable')
    })

    socket.on('auth:expired', () => {
      subscribed = false

      report('expired')

      socket.disconnect()
      logout()
    })

    // Periodically revalidate room access and refresh
    // the snapshot to recover a missed notification.
    const validationTimer = setInterval(() => {
      if (!socket.connected) return

      if (subscribed) {
        scheduleRefresh()
      }

      subscribe()
    }, REVALIDATION_INTERVAL)

    socket.connect()

    return () => {
      disposed = true

      clearTimeout(refreshTimer)
      clearInterval(validationTimer)

      socket.removeAllListeners()

      // Disconnecting automatically leaves every
      // room associated with this socket.
      socket.disconnect()
    }
  }, [sessionId, token, onUpdate, logout])

  if (!sessionId || !token) {
    return 'idle'
  }

  if (connection.sessionId !== sessionId) {
    return 'connecting'
  }

  return connection.status
}
