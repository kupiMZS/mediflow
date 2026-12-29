const bearer = [{ bearerAuth: [] }]

const success = {
  '200': {
    description: 'Request completed successfully',
    content: {
      'application/json': {
        schema: {
          type: 'object',
          additionalProperties: true,
        },
      },
    },
  },
}

const unauthorized = {
  '401': { description: 'Authentication required or invalid credentials' },
  '403': { description: 'Insufficient permissions' },
  '400': { description: 'Invalid request data' },
  '500': { description: 'Internal server error' },
}

function endpoint(summary, tags, security = true) {
  return {
    summary,
    tags: [tags],
    ...(security ? { security: bearer } : {}),
    responses: {
      ...success,
      ...unauthorized,
    },
  }
}

const uuidParam = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'string', format: 'uuid' },
}

const appointmentBody = {
  required: true,
  content: {
    'application/json': {
      schema: {
        type: 'object',
        required: ['sessionId'],
        properties: {
          sessionId: { type: 'string' },
          patientId: {
            type: 'string',
            description: 'Required when booking on behalf of another patient.',
          },
        },
        additionalProperties: false,
      },
    },
  },
}

const swaggerSpec = {
  openapi: '3.0.3',

  info: {
    title: 'MediFlow Healthcare Management API',
    version: '1.0.0',
    description: `
MediFlow is a healthcare center management platform.

It provides authentication, patient registration, doctor scheduling,
appointment booking, real-time queue management, notifications
and administrative audit tracking.

### Authentication
Use the login endpoint to obtain a JWT token.
Click Authorize and enter:

Bearer YOUR_JWT_TOKEN

### Roles
- ADMIN: Administrative operations.
- DOCTOR: Consultation and queue operations.
- RECEPTIONIST: Patient registration and check-in.
- PATIENT: Personal appointments and queue tracking.
    `,
  },

  servers: [
    {
      url: 'https://mediflow-6aqj.onrender.com/api',
      description: 'Production API',
    },
    {
      url: 'http://localhost:5000/api',
      description: 'Local development API',
    },
  ],

  tags: [
    { name: 'Authentication' },
    { name: 'Branches' },
    { name: 'Doctors' },
    { name: 'Patients' },
    { name: 'Sessions' },
    { name: 'Appointments' },
    { name: 'Queue' },
    { name: 'Notifications' },
    { name: 'Audit' },
  ],

  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Enter your MediFlow JWT access token.',
      },
    },

    schemas: {
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: {
            type: 'string',
            format: 'email',
            example: 'admin@mediflow.demo',
          },
          password: {
            type: 'string',
            format: 'password',
          },
        },
        additionalProperties: false,
      },

      CreatePatientRequest: {
        type: 'object',
        required: ['name', 'phone', 'dateOfBirth'],
        properties: {
          name: {
            type: 'string',
            minLength: 2,
            maxLength: 100,
            example: 'Demo Patient',
          },
          phone: {
            type: 'string',
            pattern: '^\\+?[0-9]{7,15}$',
            example: '+8801700000000',
          },
          dateOfBirth: {
            type: 'string',
            format: 'date',
            example: '1995-05-15',
          },
        },
        additionalProperties: false,
      },

      CreateSessionRequest: {
        type: 'object',
        required: [
          'doctorId',
          'branchId',
          'startsAt',
          'endsAt',
          'capacity',
        ],
        properties: {
          doctorId: { type: 'string' },
          branchId: { type: 'string' },
          startsAt: {
            type: 'string',
            format: 'date-time',
          },
          endsAt: {
            type: 'string',
            format: 'date-time',
          },
          capacity: {
            type: 'integer',
            minimum: 1,
            maximum: 200,
            example: 20,
          },
        },
        additionalProperties: false,
      },

      CreateAppointmentRequest: {
        type: 'object',
        required: ['sessionId'],
        properties: {
          sessionId: { type: 'string' },
          patientId: { type: 'string' },
        },
        additionalProperties: false,
      },

      Branch: {
        type: 'object',
        required: ['id', 'name', 'address'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', example: 'Dhaka Branch' },
          address: { type: 'string', example: 'Dhanmondi, Dhaka' },
        },
      },

      Doctor: {
        type: 'object',
        required: ['id', 'name', 'specialization'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', example: 'Demo Doctor One' },
          specialization: {
            type: 'string',
            example: 'Cardiology',
          },
        },
      },

      BranchListResponse: {
        type: 'object',
        required: ['branches'],
        properties: {
          branches: {
            type: 'array',
            items: { $ref: '#/components/schemas/Branch' },
          },
        },
      },

      DoctorListResponse: {
        type: 'object',
        required: ['doctors'],
        properties: {
          doctors: {
            type: 'array',
            items: { $ref: '#/components/schemas/Doctor' },
          },
        },
      },

      Pagination: {
        "type": "object",
        "required": [
                "page",
                "limit",
                "total",
                "totalPages"
        ],
        "properties": {
                "page": {
                        "type": "integer"
                },
                "limit": {
                        "type": "integer"
                },
                "total": {
                        "type": "integer"
                },
                "totalPages": {
                        "type": "integer"
                }
        }
},

      QueuePositionResponse: {
        "type": "object",
        "required": [
                "appointmentId",
                "serial",
                "status",
                "session",
                "nowServing",
                "waitingPatients",
                "patientsAhead",
                "queuePosition",
                "estimatedWaitMinutes",
                "estimatedConsultationMinutes",
                "queueAvailable",
                "sessionStarted",
                "updatedAt"
        ],
        "properties": {
                "appointmentId": {
                        "type": "string",
                        "format": "uuid"
                },
                "serial": {
                        "type": "integer"
                },
                "status": {
                        "type": "string",
                        "enum": [
                                "BOOKED",
                                "CHECKED_IN",
                                "IN_CONSULTATION",
                                "COMPLETED",
                                "CANCELLED",
                                "NO_SHOW"
                        ]
                },
                "checkedInAt": {
                        "type": "string",
                        "format": "date-time",
                        "nullable": true
                },
                "calledAt": {
                        "type": "string",
                        "format": "date-time",
                        "nullable": true
                },
                "completedAt": {
                        "type": "string",
                        "format": "date-time",
                        "nullable": true
                },
                "session": {
                        "type": "object",
                        "required": [
                                "id",
                                "startsAt",
                                "endsAt",
                                "status",
                                "branch",
                                "doctor"
                        ],
                        "properties": {
                                "id": {
                                        "type": "string",
                                        "format": "uuid"
                                },
                                "startsAt": {
                                        "type": "string",
                                        "format": "date-time"
                                },
                                "endsAt": {
                                        "type": "string",
                                        "format": "date-time"
                                },
                                "status": {
                                        "type": "string",
                                        "enum": [
                                                "OPEN",
                                                "CLOSED",
                                                "CANCELLED"
                                        ]
                                },
                                "branch": {
                                        "type": "object",
                                        "properties": {
                                                "id": {
                                                        "type": "string",
                                                        "format": "uuid"
                                                },
                                                "name": {
                                                        "type": "string"
                                                }
                                        }
                                },
                                "doctor": {
                                        "type": "object",
                                        "properties": {
                                                "name": {
                                                        "type": "string"
                                                },
                                                "specialization": {
                                                        "type": "string"
                                                }
                                        }
                                }
                        }
                },
                "nowServing": {
                        "type": "integer",
                        "nullable": true
                },
                "waitingPatients": {
                        "type": "integer"
                },
                "patientsAhead": {
                        "type": "integer",
                        "nullable": true
                },
                "queuePosition": {
                        "type": "integer",
                        "nullable": true
                },
                "estimatedWaitMinutes": {
                        "type": "integer",
                        "nullable": true
                },
                "estimatedConsultationMinutes": {
                        "type": "integer"
                },
                "queueAvailable": {
                        "type": "boolean"
                },
                "sessionStarted": {
                        "type": "boolean"
                },
                "updatedAt": {
                        "type": "string",
                        "format": "date-time"
                }
        }
},

      Notification: {
        "type": "object",
        "required": [
                "id",
                "title",
                "message",
                "readAt",
                "createdAt"
        ],
        "properties": {
                "id": {
                        "type": "string",
                        "format": "uuid"
                },
                "title": {
                        "type": "string"
                },
                "message": {
                        "type": "string"
                },
                "readAt": {
                        "type": "string",
                        "format": "date-time",
                        "nullable": true
                },
                "createdAt": {
                        "type": "string",
                        "format": "date-time"
                }
        }
},

      NotificationListResponse: {
        "type": "object",
        "required": [
                "notifications",
                "pagination",
                "unreadCount"
        ],
        "properties": {
                "notifications": {
                        "type": "array",
                        "items": {
                                "$ref": "#/components/schemas/Notification"
                        }
                },
                "pagination": {
                        "$ref": "#/components/schemas/Pagination"
                },
                "unreadCount": {
                        "type": "integer"
                }
        }
},

      UnreadCountResponse: {
        "type": "object",
        "required": [
                "unreadCount"
        ],
        "properties": {
                "unreadCount": {
                        "type": "integer"
                }
        }
},

      AuditActor: {
        "type": "object",
        "required": [
                "id",
                "name",
                "role"
        ],
        "properties": {
                "id": {
                        "type": "string",
                        "format": "uuid"
                },
                "name": {
                        "type": "string"
                },
                "role": {
                        "type": "string",
                        "enum": [
                                "ADMIN",
                                "DOCTOR",
                                "RECEPTIONIST",
                                "PATIENT"
                        ]
                }
        }
},

      AuditLog: {
        "type": "object",
        "required": [
                "id",
                "actorId",
                "action",
                "entity",
                "entityId",
                "details",
                "createdAt",
                "actor"
        ],
        "properties": {
                "id": {
                        "type": "string",
                        "format": "uuid"
                },
                "actorId": {
                        "type": "string",
                        "format": "uuid"
                },
                "action": {
                        "type": "string"
                },
                "entity": {
                        "type": "string"
                },
                "entityId": {
                        "type": "string",
                        "nullable": true
                },
                "details": {
                        "type": "object",
                        "nullable": true,
                        "properties": {
                                "status": {
                                        "type": "string"
                                },
                                "sessionId": {
                                        "type": "string",
                                        "format": "uuid"
                                }
                        }
                },
                "createdAt": {
                        "type": "string",
                        "format": "date-time"
                },
                "actor": {
                        "$ref": "#/components/schemas/AuditActor"
                }
        }
},

      AuditListResponse: {
        "type": "object",
        "required": [
                "logs",
                "pagination"
        ],
        "properties": {
                "logs": {
                        "type": "array",
                        "items": {
                                "$ref": "#/components/schemas/AuditLog"
                        }
                },
                "pagination": {
                        "$ref": "#/components/schemas/Pagination"
                }
        }
},

      AuditActionCount: {
        "type": "object",
        "required": [
                "action",
                "count"
        ],
        "properties": {
                "action": {
                        "type": "string"
                },
                "count": {
                        "type": "integer"
                }
        }
},

      AuditStatsResponse: {
        "type": "object",
        "required": [
                "totalEvents",
                "last24Hours",
                "uniqueActors",
                "actions",
                "generatedAt"
        ],
        "properties": {
                "totalEvents": {
                        "type": "integer"
                },
                "last24Hours": {
                        "type": "integer"
                },
                "uniqueActors": {
                        "type": "integer"
                },
                "actions": {
                        "type": "array",
                        "items": {
                                "$ref": "#/components/schemas/AuditActionCount"
                        }
                },
                "generatedAt": {
                        "type": "string",
                        "format": "date-time"
                }
        }
},


      Session: {
        type: 'object',
        required: [
          'id', 'doctorId', 'branchId',
          'startsAt', 'endsAt', 'capacity',
          'status', 'doctor', 'branch',
          'booked', 'available'
        ],
        properties: {
          id: { type: 'string', format: 'uuid' },
          doctorId: { type: 'string', format: 'uuid' },
          branchId: { type: 'string', format: 'uuid' },
          startsAt: { type: 'string', format: 'date-time' },
          endsAt: { type: 'string', format: 'date-time' },
          capacity: { type: 'integer' },
          nextSerial: { type: 'integer' },
          status: {
            type: 'string',
            enum: ['OPEN', 'CLOSED', 'CANCELLED']
          },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
          booked: { type: 'integer' },
          available: { type: 'integer' },
          doctor: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              specialization: { type: 'string' },
              user: {
                type: 'object',
                properties: {
                  name: { type: 'string' }
                }
              }
            }
          },
          branch: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              name: { type: 'string' },
              address: { type: 'string' }
            }
          }
        }
      },

      SessionListResponse: {
        type: 'object',
        required: ['sessions'],
        properties: {
          sessions: {
            type: 'array',
            items: {
              $ref: '#/components/schemas/Session'
            }
          }
        }
      },

      SessionMutationResponse: {
        type: 'object',
        required: ['message', 'session'],
        properties: {
          message: { type: 'string' },
          session: {
            $ref: '#/components/schemas/Session'
          }
        }
      },

      QueuePositionEnvelope: {
        type: 'object',
        required: ['queue'],
        properties: {
          queue: {
            $ref: '#/components/schemas/QueuePositionResponse'
          }
        }
      },

      NotificationReadResponse: {
        type: 'object',
        required: ['message', 'notification'],
        properties: {
          message: { type: 'string' },
          notification: {
            $ref: '#/components/schemas/Notification'
          }
        }
      },

      NotificationReadAllResponse: {
        type: 'object',
        required: ['message', 'updatedCount'],
        properties: {
          message: { type: 'string' },
          updatedCount: { type: 'integer' }
        }
      },

      ErrorResponse: {
        type: 'object',
        properties: {
          message: { type: 'string' },
          code: { type: 'string' },
        },
      },
    },
  },

  paths: {
    '/health': {
      get: {
        ...endpoint('Check API and database health', 'Authentication', false),
        responses: {
          '200': { description: 'API and database healthy' },
          '503': { description: 'Database unavailable' },
        },
      },
    },

    '/auth/health': {
      get: endpoint('Check authentication module health', 'Authentication', false),
    },

    '/auth/login': {
      post: {
        ...endpoint('Authenticate a user and obtain a JWT', 'Authentication', false),
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/LoginRequest' },
            },
          },
        },
        responses: {
          '200': { description: 'Login successful; returns JWT and user information' },
          '400': { description: 'Invalid login data' },
          '401': { description: 'Invalid email or password' },
          '429': { description: 'Too many login attempts' },
        },
      },
    },

    '/auth/me': {
      get: endpoint('Get the authenticated user profile', 'Authentication'),
    },

    '/admin/check': {
      get: endpoint('Verify administrator access', 'Authentication'),
    },

    '/doctor/check': {
      get: endpoint('Verify doctor access', 'Authentication'),
    },

    '/reception/check': {
      get: endpoint('Verify receptionist access', 'Authentication'),
    },

    '/patient/check': {
      get: endpoint('Verify patient access', 'Authentication'),
    },

    '/branches': {
      get: {
        ...endpoint('List branches accessible to the authenticated user', 'Branches'),
        description: 'Receptionists see only their assigned branches. Other authenticated roles can see all branches.',
        responses: {
          '200': {
            description: 'Branches retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/BranchListResponse' },
              },
            },
          },
          ...unauthorized,
        },
      },
    },

    '/doctors': {
      get: {
        ...endpoint('List available doctors', 'Doctors'),
        description: 'Returns active doctors. When branchId is provided, only doctors with an open, non-expired session at that branch are returned. Receptionists are restricted to their assigned branches.',
        parameters: [
          {
            name: 'branchId',
            in: 'query',
            description: 'Filter doctors by branch ID.',
            schema: { type: 'string' },
          },
        ],
        responses: {
          '200': {
            description: 'Doctors retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/DoctorListResponse' },
              },
            },
          },
          ...unauthorized,
        },
      },
    },

    '/patients/me': {
      get: endpoint('Get the authenticated patient profile', 'Patients'),
    },

    '/patients': {
      get: {
        ...endpoint('Search registered patients', 'Patients'),
        parameters: [
          {
            name: 'q',
            in: 'query',
            required: true,
            schema: {
              type: 'string',
              minLength: 2,
              maxLength: 100,
            },
          },
        ],
      },

      post: {
        ...endpoint('Register a patient', 'Patients'),
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/CreatePatientRequest',
              },
            },
          },
        },
        responses: {
          '201': { description: 'Patient registered successfully' },
          ...unauthorized,
          '409': { description: 'Conflicting patient record' },
        },
      },
    },

    '/sessions': {
      get: {
        ...endpoint('List consultation sessions', 'Sessions'),
        parameters: [
          {
            name: 'branchId',
            in: 'query',
            schema: { type: 'string' },
          },
          {
            name: 'doctorId',
            in: 'query',
            schema: { type: 'string' },
          },
          {
            name: 'status',
            in: 'query',
            schema: {
              type: 'string',
              enum: ['OPEN', 'CLOSED', 'CANCELLED'],
            },
          },
        ],
        responses: {
          '200': {
            description: 'Sessions retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/SessionListResponse'
                }
              }
            }
          },
          ...unauthorized,
        },
      },

      post: {
        ...endpoint('Create a consultation session (ADMIN only)', 'Sessions'),
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/CreateSessionRequest',
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Session created successfully',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/SessionMutationResponse'
                }
              }
            }
          },
          ...unauthorized,
          '404': { description: 'Doctor or branch not found' },
          '409': { description: 'Doctor unavailable or overlapping session' },
        },
      },
    },

    '/appointments': {
      get: {
        ...endpoint('List appointments accessible to the current user', 'Appointments'),
        parameters: [
          {
            name: 'sessionId',
            in: 'query',
            schema: { type: 'string' },
          },
          {
            name: 'status',
            in: 'query',
            schema: {
              type: 'string',
              enum: [
                'BOOKED',
                'CHECKED_IN',
                'IN_CONSULTATION',
                'COMPLETED',
                'CANCELLED',
                'NO_SHOW',
              ],
            },
          },
        ],
      },

      post: {
        ...endpoint('Book an appointment', 'Appointments'),
        requestBody: appointmentBody,
        responses: {
          '201': { description: 'Appointment booked successfully' },
          ...unauthorized,
          '409': { description: 'Appointment conflict or session capacity reached' },
        },
      },
    },

    '/appointments/{id}/cancel': {
      patch: {
        ...endpoint('Cancel an appointment', 'Appointments'),
        parameters: [uuidParam],
      },
    },

    '/queue/appointments/{id}/check-in': {
      patch: {
        ...endpoint('Check in a patient (RECEPTIONIST only)', 'Queue'),
        parameters: [uuidParam],
      },
    },

    '/queue/sessions/{sessionId}/call-next': {
      post: {
        ...endpoint('Call the next waiting patient (DOCTOR only)', 'Queue'),
        parameters: [
          {
            name: 'sessionId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
      },
    },

    '/queue/appointments/{id}/complete': {
      patch: {
        ...endpoint('Complete a consultation (DOCTOR only)', 'Queue'),
        parameters: [uuidParam],
      },
    },

    '/queue/appointments/{id}/no-show': {
      patch: {
        ...endpoint('Mark a patient as no-show', 'Queue'),
        parameters: [uuidParam],
      },
    },

    '/queue/appointments/{id}/position': {
      get: {
        ...endpoint('Get the authenticated patient queue position', 'Queue'),
        parameters: [uuidParam],
        responses: {
          '200': {
            description: 'Patient queue position retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/QueuePositionEnvelope'
                }
              }
            }
          },
          ...unauthorized,
          '404': { description: 'Appointment not found' },
        },
      },
    },

    '/notifications': {
      get: {
        ...endpoint('List personal notifications', 'Notifications'),
        parameters: [
          {
            name: 'page',
            in: 'query',
            schema: { type: 'integer', minimum: 1, default: 1 },
          },
          {
            name: 'limit',
            in: 'query',
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
          },
          {
            name: 'status',
            in: 'query',
            schema: {
              type: 'string',
              enum: ['all', 'read', 'unread'],
              default: 'all',
            },
          },
        ],
        responses: {
          '200': {
            description: 'Personal notifications retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/NotificationListResponse'
                }
              }
            }
          },
          ...unauthorized,
        },
      },
    },

    '/notifications/unread-count': {
      get: {
        ...endpoint('Get personal unread notification count', 'Notifications'),
        responses: {
          '200': {
            description: 'Unread notification count retrieved',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/UnreadCountResponse'
                }
              }
            }
          },
          ...unauthorized,
        },
      },
    },

    '/notifications/read-all': {
      patch: {
        ...endpoint('Mark all personal notifications as read', 'Notifications'),
        responses: {
          '200': {
            description: 'All personal notifications marked as read',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/NotificationReadAllResponse'
                }
              }
            }
          },
          ...unauthorized,
        },
      },
    },

    '/notifications/{id}/read': {
      patch: {
        ...endpoint('Mark a notification as read', 'Notifications'),
        parameters: [uuidParam],
        responses: {
          '200': {
            description: 'Notification marked as read',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/NotificationReadResponse'
                }
              }
            }
          },
          ...unauthorized,
          '404': { description: 'Notification not found' },
        },
      },
    },

    '/audit-logs': {
      get: {
        ...endpoint('Search administrative audit records (ADMIN only)', 'Audit'),
        parameters: [
          ...[
            ['page', 'integer'],
            ['limit', 'integer'],
            ['action', 'string'],
            ['actorId', 'string'],
            ['entity', 'string'],
            ['search', 'string'],
            ['from', 'string'],
            ['to', 'string'],
          ].map(([name, type]) => ({
            name,
            in: 'query',
            schema: {
              type,
              ...(name === 'from' || name === 'to'
                ? { format: 'date-time' }
                : {}),
            },
          })),
        ],
        responses: {
          '200': {
            description: 'Audit records retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/AuditListResponse'
                }
              }
            }
          },
          ...unauthorized,
        },
      },
    },

    '/audit-logs/stats': {
      get: {
        ...endpoint('Get administrative audit statistics (ADMIN only)', 'Audit'),
        responses: {
          '200': {
            description: 'Audit statistics retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/AuditStatsResponse'
                }
              }
            }
          },
          ...unauthorized,
        },
      },
    },
  },
}

export default swaggerSpec
