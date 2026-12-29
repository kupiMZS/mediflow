import prisma from '../../config/prisma.js'

const appointmentStatuses = new Set([
  'BOOKED',
  'CHECKED_IN',
  'IN_CONSULTATION',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
])

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const auditSelect = {
  id: true,
  actorId: true,
  action: true,
  entity: true,
  entityId: true,
  details: true,
  createdAt: true,

  actor: {
    select: {
      id: true,
      name: true,
      role: true,
    },
  },
}

/**
 * Never expose arbitrary JSON metadata.
 *
 * Only explicitly approved metadata is
 * returned through the administrative API.
 */
function safeDetails(details) {
  if (
    !details ||
    typeof details !== 'object' ||
    Array.isArray(details)
  ) {
    return null
  }

  const result = {}

  if (
    appointmentStatuses.has(details.status)
  ) {
    result.status = details.status
  }

  if (
    typeof details.sessionId === 'string' &&
    uuidPattern.test(details.sessionId)
  ) {
    result.sessionId = details.sessionId
  }

  return Object.keys(result).length
    ? result
    : null
}

function serializeAuditLog(log) {
  return {
    id: log.id,
    actorId: log.actorId,
    action: log.action,
    entity: log.entity,
    entityId: log.entityId,
    details: safeDetails(log.details),
    createdAt: log.createdAt,
    actor: log.actor,
  }
}

function buildWhere(query) {
  const where = {}

  if (query.action) {
    where.action = query.action
  }

  if (query.actorId) {
    where.actorId = query.actorId
  }

  if (query.entity) {
    where.entity = query.entity
  }

  if (query.from || query.to) {
    where.createdAt = {
      ...(query.from
        ? { gte: query.from }
        : {}),

      ...(query.to
        ? { lt: query.to }
        : {}),
    }
  }

  if (query.search) {
    where.OR = [
      {
        action: {
          contains: query.search,
          mode: 'insensitive',
        },
      },
      {
        entity: {
          contains: query.search,
          mode: 'insensitive',
        },
      },
      {
        actor: {
          is: {
            name: {
              contains: query.search,
              mode: 'insensitive',
            },
          },
        },
      },
    ]
  }

  return where
}

export async function listAuditLogs(query) {
  const {
    page,
    limit,
  } = query

  const where = buildWhere(query)

  const [total, logs] =
    await prisma.$transaction(
      [
        prisma.auditLog.count({
          where,
        }),

        prisma.auditLog.findMany({
          where,

          select: auditSelect,

          orderBy: [
            { createdAt: 'desc' },
            { id: 'desc' },
          ],

          skip: (page - 1) * limit,
          take: limit,
        }),
      ],
      {
        isolationLevel: 'RepeatableRead',
      }
    )

  return {
    logs: logs.map(serializeAuditLog),

    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}

export async function getAuditStats() {
  const now = new Date()

  const since = new Date(
    now.getTime() - 24 * 60 * 60 * 1000
  )

  const [
    totalEvents,
    last24Hours,
    actorGroups,
    actionGroups,
  ] = await prisma.$transaction(
    [
      prisma.auditLog.count(),

      prisma.auditLog.count({
        where: {
          createdAt: {
            gte: since,
            lte: now,
          },
        },
      }),

      prisma.auditLog.groupBy({
        by: ['actorId'],
      }),

      prisma.auditLog.groupBy({
        by: ['action'],

        _count: {
          _all: true,
        },
      }),
    ],
    {
      isolationLevel: 'RepeatableRead',
    }
  )

  return {
    totalEvents,
    last24Hours,
    uniqueActors: actorGroups.length,

    actions: actionGroups
      .map(group => ({
        action: group.action,
        count: group._count._all,
      }))
      .sort((a, b) =>
        b.count - a.count ||
        a.action.localeCompare(b.action)
      ),

    generatedAt: now.toISOString(),
  }
}
