type ExampleRecord = {
  id: string
  project: string
  team: string
  status: 'Planned' | 'In progress' | 'Complete'
}

export const exampleRecords: readonly ExampleRecord[] = [
  { id: 'EX-001', project: 'Cedar Atlas', team: 'Field Notes', status: 'Planned' },
  { id: 'EX-002', project: 'Harbor Sketch', team: 'Studio North', status: 'In progress' },
  { id: 'EX-003', project: 'Juniper Trail', team: 'Map Room', status: 'Complete' },
]
