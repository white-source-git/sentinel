// MongoDB initialization script
// This runs when the container is first created

db = db.getSiblingDB('sentinel')

// Create application user
db.createUser({
  user: 'sentinel_app',
  pwd: 'sentinel_app_password',
  roles: [
    {
      role: 'readWrite',
      db: 'sentinel'
    }
  ]
})

// Create indexes for better query performance
db.createCollection('projects')
db.createCollection('errorgroups')
db.createCollection('errorevents')
db.createCollection('users')
db.createCollection('alerts')
db.createCollection('releases')

// Projects indexes
db.projects.createIndex({ slug: 1 }, { unique: true })
db.projects.createIndex({ apiKey: 1 }, { unique: true })
db.projects.createIndex({ ownerId: 1 })

// ErrorGroups indexes
db.errorgroups.createIndex({ projectId: 1, fingerprint: 1 }, { unique: true })
db.errorgroups.createIndex({ projectId: 1, status: 1, lastSeen: -1 })
db.errorgroups.createIndex({ projectId: 1, count: -1 })
db.errorgroups.createIndex({ projectId: 1, firstSeen: -1 })

// ErrorEvents indexes
db.errorevents.createIndex({ groupId: 1, timestamp: -1 })
db.errorevents.createIndex({ projectId: 1, timestamp: -1 })
db.errorevents.createIndex({ eventId: 1 }, { unique: true })

// Users indexes
db.users.createIndex({ email: 1 }, { unique: true })

// Alerts indexes
db.alerts.createIndex({ projectId: 1, groupId: 1, sentAt: -1 })

print('MongoDB initialization completed!')
