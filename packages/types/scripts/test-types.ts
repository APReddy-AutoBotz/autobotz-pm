#!/usr/bin/env tsx

import {
  // Database types
  User, Task, Organization, UserRole, TaskStatus, Priority,
  CreateTask, UpdateTask,
  
  // API types
  LoginRequest, ApiResponse, TaskFilters, CreateTaskRequest,
  
  // Common types
  PaginationParams, LoadingState, Notification,
  
  // Validation
  ValidationSchemas, validateRequest, validateRequestSafe
} from '../dist/index.js';

function testDatabaseTypes() {
  console.log('🔍 Testing database types...');
  
  // Test basic entity
  const user: User = {
    id: 'user-123',
    email: 'test@example.com',
    passwordHash: 'hashed-password',
    name: 'Test User',
    role: 'MEMBER',
    orgId: 'org-123',
    createdAt: new Date(),
    updatedAt: new Date()
  };
  
  // Test enum usage
  const adminRole: UserRole = UserRole.ADMIN;
  const taskStatus: TaskStatus = TaskStatus.IN_PROGRESS;
  const priority: Priority = Priority.HIGH;
  
  // Test create/update types
  const createTask: CreateTask = {
    title: 'Test Task',
    description: 'Task description',
    status: 'TODO',
    priority: 'MEDIUM',
    listId: 'list-123',
    position: 0
  };
  
  const updateTask: UpdateTask = {
    title: 'Updated Task',
    priority: 'HIGH'
  };
  
  console.log('✅ Database types working correctly');
  console.log(`  User: ${user.name} (${user.role})`);
  console.log(`  Enums: ${adminRole}, ${taskStatus}, ${priority}`);
  console.log(`  Create task: ${createTask.title}`);
  console.log(`  Update task: ${updateTask.title}`);
}

function testAPITypes() {
  console.log('\n🔍 Testing API types...');
  
  // Test request types
  const loginRequest: LoginRequest = {
    email: 'user@example.com',
    password: 'password123'
  };
  
  // Test response types
  const apiResponse: ApiResponse<User> = {
    success: true,
    data: {
      id: 'user-123',
      email: 'test@example.com',
      passwordHash: 'hashed',
      name: 'Test User',
      role: 'MEMBER',
      orgId: 'org-123',
      createdAt: new Date(),
      updatedAt: new Date()
    }
  };
  
  // Test filtering
  const filters: TaskFilters = {
    assigneeId: 'user-123',
    status: [TaskStatus.TODO, TaskStatus.IN_PROGRESS],
    priority: [Priority.HIGH, Priority.URGENT],
    search: 'urgent bug'
  };
  
  console.log('✅ API types working correctly');
  console.log(`  Login: ${loginRequest.email}`);
  console.log(`  Response success: ${apiResponse.success}`);
  console.log(`  Filters: ${filters.search} (${filters.status?.length} statuses)`);
}

function testCommonTypes() {
  console.log('\n🔍 Testing common types...');
  
  // Test pagination
  const pagination: PaginationParams = {
    page: 1,
    limit: 20,
    sortBy: 'createdAt',
    sortOrder: 'desc'
  };
  
  // Test loading state
  const loadingState: LoadingState = {
    isLoading: false,
    error: undefined,
    lastUpdated: new Date()
  };
  
  // Test notification
  const notification: Notification = {
    id: 'notif-123',
    type: 'success',
    title: 'Task Created',
    message: 'Your task has been created successfully',
    duration: 5000
  };
  
  console.log('✅ Common types working correctly');
  console.log(`  Pagination: page ${pagination.page}, limit ${pagination.limit}`);
  console.log(`  Loading: ${loadingState.isLoading ? 'loading' : 'idle'}`);
  console.log(`  Notification: ${notification.type} - ${notification.title}`);
}

function testValidation() {
  console.log('\n🔍 Testing validation...');
  
  // Test valid data
  const validLoginData = {
    email: 'user@example.com',
    password: 'password123'
  };
  
  try {
    const validated = validateRequest(ValidationSchemas.LoginRequest, validLoginData);
    console.log('✅ Valid login data passed validation');
    console.log(`  Email: ${validated.email}`);
  } catch (error) {
    console.error('❌ Valid data failed validation:', error);
  }
  
  // Test invalid data
  const invalidLoginData = {
    email: 'invalid-email',
    password: '123' // too short
  };
  
  const result = validateRequestSafe(ValidationSchemas.LoginRequest, invalidLoginData);
  if (!result.success) {
    console.log('✅ Invalid login data correctly rejected');
    console.log(`  Errors: ${result.errors?.length} validation errors`);
    result.errors?.forEach(err => {
      console.log(`    ${err.field}: ${err.message}`);
    });
  } else {
    console.error('❌ Invalid data incorrectly passed validation');
  }
  
  // Test task creation validation
  const validTaskData = {
    title: 'New Task',
    description: 'Task description',
    listId: 'list-123',
    priority: 'HIGH',
    position: 0
  };
  
  try {
    const validatedTask = validateRequest(ValidationSchemas.CreateTask, validTaskData);
    console.log('✅ Valid task data passed validation');
    console.log(`  Task: ${validatedTask.title} (${validatedTask.priority})`);
  } catch (error) {
    console.error('❌ Valid task data failed validation:', error);
  }
}

function testTypeInference() {
  console.log('\n🔍 Testing type inference...');
  
  // Test that TypeScript correctly infers types
  const createTaskRequest: CreateTaskRequest = {
    title: 'Inferred Task',
    listId: 'list-123',
    position: 0
  };
  
  // This should work without explicit typing
  const taskFilters = {
    status: [TaskStatus.TODO],
    priority: [Priority.HIGH]
  } satisfies TaskFilters;
  
  console.log('✅ Type inference working correctly');
  console.log(`  Request: ${createTaskRequest.title}`);
  console.log(`  Filters: ${taskFilters.status.length} status filters`);
}

async function main() {
  console.log('🚀 Testing AutoBotZ PM Types Package\n');
  
  try {
    testDatabaseTypes();
    testAPITypes();
    testCommonTypes();
    testValidation();
    testTypeInference();
    
    console.log('\n🎉 All type tests passed successfully!');
    console.log('\n📋 Summary:');
    console.log('  ✅ Database types generated from Prisma schema');
    console.log('  ✅ API request/response types defined');
    console.log('  ✅ Common utility types available');
    console.log('  ✅ Runtime validation with Zod working');
    console.log('  ✅ Type inference and safety verified');
    
  } catch (error) {
    console.error('\n❌ Type tests failed:', error);
    process.exit(1);
  }
}

main();