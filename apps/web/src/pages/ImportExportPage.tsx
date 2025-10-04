import React, { useState } from 'react';
import { Upload, Download, FileText, Database } from 'lucide-react';
import { ImportWizard } from '../components/ImportWizard';
import { ExportInterface } from '../components/ExportInterface';
import { PageHeader } from '../components/ui/PageHeader';

type ActiveTab = 'import' | 'export';

export const ImportExportPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('import');

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 px-4 py-6 sm:px-0">
      <PageHeader
        title="Import & Export"
        subtitle="Import data from other tools or export your organization's data for backup or migration."
        className="mb-8"
      />

      {/* Tab Navigation */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('import')}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'import'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <div className="flex items-center space-x-2">
              <Upload className="w-4 h-4" />
              <span>Import Data</span>
            </div>
          </button>
          <button
            onClick={() => setActiveTab('export')}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'export'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <div className="flex items-center space-x-2">
              <Download className="w-4 h-4" />
              <span>Export Data</span>
            </div>
          </button>
        </nav>
      </div>

      {/* Tab Content */}
      <div className="bg-white rounded-lg shadow">
        {activeTab === 'import' && (
          <div className="p-6">
            <div className="mb-6">
              <h2 className="text-lg font-medium text-gray-900 mb-2">Import Data</h2>
              <p className="text-sm text-gray-600">
                Import tasks and projects from CSV files or Trello exports. You can preview the data before importing.
              </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-center space-x-3 mb-3">
                  <FileText className="w-6 h-6 text-blue-500" />
                  <h3 className="font-medium text-gray-900">CSV Import</h3>
                </div>
                <p className="text-sm text-gray-600 mb-3">
                  Import tasks from a CSV file with customizable field mapping.
                </p>
                <ul className="text-xs text-gray-500 space-y-1">
                  <li>• Supports task title, description, status, priority</li>
                  <li>• Assignee mapping by email</li>
                  <li>• Project and board organization</li>
                  <li>• Custom field mapping</li>
                </ul>
              </div>
              
              <div className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-center space-x-3 mb-3">
                  <Database className="w-6 h-6 text-green-500" />
                  <h3 className="font-medium text-gray-900">Trello Import</h3>
                </div>
                <p className="text-sm text-gray-600 mb-3">
                  Import boards, lists, and cards from Trello JSON export.
                </p>
                <ul className="text-xs text-gray-500 space-y-1">
                  <li>• Complete board structure</li>
                  <li>• Cards with descriptions and due dates</li>
                  <li>• Checklists as subtasks</li>
                  <li>• Automatic organization</li>
                </ul>
              </div>
            </div>

            <ImportWizard />
          </div>
        )}

        {activeTab === 'export' && (
          <div className="p-6">
            <div className="mb-6">
              <h2 className="text-lg font-medium text-gray-900 mb-2">Export Data</h2>
              <p className="text-sm text-gray-600">
                Export your organization's data in CSV or JSON format. You can filter by projects and boards.
              </p>
            </div>

            <ExportInterface />
          </div>
        )}
      </div>
    </div>
  );
};