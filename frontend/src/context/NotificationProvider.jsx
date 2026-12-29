import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { io } from 'socket.io-client'

import { useAuth } from './AuthContext'

import NotificationContext
  from './NotificationContext'

import api from '../services/api'

const REFRESH_DELAY = 150
const REFRESH_INTERVAL = 30000

function getSocketUrl() {
  if (import.meta.env.VITE_SOCKET_URL) {
    return import.meta.env.VITE_SOCKET_URL
  }

  return new URL(
    import.meta.env.VITE_API_URL || '/api',
    window.location.origin
  ).origin
}

export default function NotificationProvider({
  children,
}) {
  const {
    user,
    token,
    logout,
  } = useAuth()

  const enabled = Boolean(
    token && user?.role === 'PATIENT'
  )

  const [snapshot, setSnapshot] = useState({
    token: null,
    unreadCount: null,
    revision: 0,
  })

  const [connection, setConnection] =
    useState({
      token: null,
      status: 'idle',
    })

  const refreshRef = useRef(null)

  const refresh = useCallback(() => {
    return refreshRef.current?.()
  }, [])

  useEffect(() => {
    if (!enabled) return

    let disposed = false
    let requestController = null
    let refreshTimer = null

    const socket = io(getSocketUrl(), {
      auth: { token },

      autoConnect: false,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 5000,
    })

    function report(status) {
      if (!disposed) {
        setConnection({
          token,
          status,
        })
      }
    }

    async function refreshCount() {
      if (disposed) return

      requestController?.abort()

      const controller =
        new AbortController()

      requestController = controller

      try {
        const response = await api.get(
          '/notifications/unread-count',
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },

            signal: controller.signal,
          }
        )

        if (
          disposed ||
          controller.signal.aborted
        ) {
          return
        }

        setSnapshot(previous => ({
          token,

          unreadCount:
            response.data.unreadCount,

          revision: previous.revision + 1,
        }))
      } catch (error) {
        if (
          disposed ||
          controller.signal.aborted
        ) {
          return
        }

        if (error.response?.status === 401) {
          logout()
          return
        }

        // An unavailable counter must not
        // be displayed as zero unread messages.
        setSnapshot(previous => ({
          token,
          unreadCount: null,
          revision: previous.revision + 1,
        }))
      }
    }

    function scheduleRefresh() {
      if (disposed) return

      clearTimeout(refreshTimer)

      refreshTimer = setTimeout(
        refreshCount,
        REFRESH_DELAY
      )
    }

    refreshRef.current = refreshCount

    socket.on('connection:ready', () => {
      report('live')

      // Recover notifications received before
      // connection or while disconnected.
      scheduleRefresh()
    })

    socket.on(
      'notification:updated',
      scheduleRefresh
    )

    socket.on('disconnect', () => {
      report('offline')
    })

    socket.on('connect_error', () => {
      report('offline')
    })

    socket.on('auth:expired', () => {
      if (disposed) return

      report('expired')
      socket.disconnect()
      logout()
    })

    // Refresh on return to the browser tab.
    window.addEventListener(
      'focus',
      scheduleRefresh
    )

    // Periodic REST revalidation works even
    // when real-time transport is unavailable.
    const pollingTimer = setInterval(
      scheduleRefresh,
      REFRESH_INTERVAL
    )

    scheduleRefresh()
    socket.connect()

    return () => {
      disposed = true

      refreshRef.current = null

      requestController?.abort()

      clearTimeout(refreshTimer)
      clearInterval(pollingTimer)

      window.removeEventListener(
        'focus',
        scheduleRefresh
      )

      socket.removeAllListeners()
      socket.disconnect()
    }
  }, [enabled, token, logout])

  const unreadCount =
    enabled && snapshot.token === token
      ? snapshot.unreadCount
      : null

  const revision =
    enabled && snapshot.token === token
      ? snapshot.revision
      : 0

  const connectionStatus =
    !enabled
      ? 'idle'
      : connection.token === token
        ? connection.status
        : 'connecting'

  const value = useMemo(() => ({
    unreadCount,
    revision,
    connectionStatus,
    refresh,
  }), [
    unreadCount,
    revision,
    connectionStatus,
    refresh,
  ])

  return (
    <NotificationContext.Provider
      value={value}
    >
      {children}
    </NotificationContext.Provider>
  )
}
