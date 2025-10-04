#!/usr/bin/env node

/**
 * Windows Path Compatibility Helper
 * Handles path quoting and command execution for Windows systems with spaces in paths
 */

const { platform } = require('os');
const path = require('path');

/**
 * Quote a path if it contains spaces and we're on Windows
 * @param {string} pathStr - The path to potentially quote
 * @returns {string} - The quoted path if necessary
 */
function quotePath(pathStr) {
  if (!pathStr) return pathStr;
  
  // Always quote paths with spaces on Windows
  if (platform() === 'win32' && pathStr.includes(' ')) {
    return `"${pathStr}"`;
  }
  
  return pathStr;
}

/**
 * Quote a working directory path for spawn/exec options
 * @param {string} cwd - The working directory path
 * @returns {string} - The properly formatted cwd
 */
function quoteCwd(cwd) {
  if (!cwd) return process.cwd();
  
  // For cwd option, we don't quote but resolve the path
  return path.resolve(cwd);
}

/**
 * Prepare command arguments for Windows compatibility
 * @param {string} command - The base command
 * @param {string[]} args - Command arguments
 * @param {object} options - Spawn/exec options
 * @returns {object} - Prepared command object
 */
function prepareCommand(command, args = [], options = {}) {
  const isWindows = platform() === 'win32';
  
  // Ensure shell is true on Windows for npm/pnpm commands
  const preparedOptions = {
    ...options,
    shell: isWindows || options.shell || false,
    cwd: quoteCwd(options.cwd)
  };
  
  // Quote any arguments that are file paths and contain spaces
  const preparedArgs = args.map(arg => {
    if (typeof arg === 'string' && (arg.includes('/') || arg.includes('\\')) && arg.includes(' ')) {
      return quotePath(arg);
    }
    return arg;
  });
  
  return {
    command,
    args: preparedArgs,
    options: preparedOptions
  };
}

/**
 * Create a command string that's safe for Windows paths with spaces
 * @param {string} command - The command to run
 * @param {string[]} args - Command arguments
 * @returns {string} - Safe command string
 */
function createSafeCommand(command, args = []) {
  const quotedArgs = args.map(arg => {
    if (typeof arg === 'string' && arg.includes(' ')) {
      return quotePath(arg);
    }
    return arg;
  });
  
  return [command, ...quotedArgs].join(' ');
}

/**
 * Get the appropriate npm/pnpm command for the current platform
 * @param {string} packageManager - 'npm' or 'pnpm'
 * @returns {string} - The command with proper extension
 */
function getPackageManagerCommand(packageManager = 'npm') {
  const isWindows = platform() === 'win32';
  
  if (isWindows) {
    return packageManager === 'pnpm' ? 'pnpm.cmd' : 'npm.cmd';
  }
  
  return packageManager;
}

/**
 * Execute a command with proper Windows path handling
 * @param {string} command - Command to execute
 * @param {object} options - Execution options
 * @returns {Promise} - Execution promise
 */
function execWithPathHandling(command, options = {}) {
  const { execSync } = require('child_process');
  
  const execOptions = {
    ...options,
    cwd: quoteCwd(options.cwd),
    shell: platform() === 'win32' || options.shell || false
  };
  
  return execSync(command, execOptions);
}

/**
 * Spawn a process with proper Windows path handling
 * @param {string} command - Command to spawn
 * @param {string[]} args - Command arguments
 * @param {object} options - Spawn options
 * @returns {ChildProcess} - Spawned process
 */
function spawnWithPathHandling(command, args = [], options = {}) {
  const { spawn } = require('child_process');
  const prepared = prepareCommand(command, args, options);
  
  return spawn(prepared.command, prepared.args, prepared.options);
}

module.exports = {
  quotePath,
  quoteCwd,
  prepareCommand,
  createSafeCommand,
  getPackageManagerCommand,
  execWithPathHandling,
  spawnWithPathHandling,
  isWindows: platform() === 'win32'
};