/**
 * Simple test script to verify comment functionality
 */

const { createCommentSchema, updateCommentSchema, getCommentsQuerySchema } = require('./src/comments/validation.ts');

console.log('Testing comment validation schemas...');

// Test createCommentSchema
try {
  const validData = {
    content: 'This is a test comment with @mention',
    taskId: 'clp123456789abcdef'
  };
  
  const result = createCommentSchema.parse(validData);
  console.log('✅ createCommentSchema works:', result);
} catch (error) {
  console.log('❌ createCommentSchema failed:', error.message);
}

// Test invalid data
try {
  const invalidData = {
    content: '',
    taskId: 'invalid-id'
  };
  
  createCommentSchema.parse(invalidData);
  console.log('❌ Should have failed validation');
} catch (error) {
  console.log('✅ Correctly rejected invalid data:', error.issues?.[0]?.message || error.message);
}

// Test updateCommentSchema
try {
  const updateData = { content: 'Updated content' };
  const result = updateCommentSchema.parse(updateData);
  console.log('✅ updateCommentSchema works:', result);
} catch (error) {
  console.log('❌ updateCommentSchema failed:', error.message);
}

// Test getCommentsQuerySchema
try {
  const queryData = { page: '1', limit: '25' };
  const result = getCommentsQuerySchema.parse(queryData);
  console.log('✅ getCommentsQuerySchema works:', result);
} catch (error) {
  console.log('❌ getCommentsQuerySchema failed:', error.message);
}

console.log('\nComment validation tests completed!');