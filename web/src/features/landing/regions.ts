// Five examples per area from the supplied OrthoSight upper-body chart.
// The focus points use source pixels on the same 1024 × 1536 male figure.
type Region = {
  name: string
  focus: readonly [number, number]
  span: number
  yaw: number
  pitch: number
  roll: number
  conditions: readonly [string, string, string, string, string]
  comingSoon?: boolean
}

export const regions: readonly Region[] = [
  {
    name: 'Shoulder', focus: [628, 265], span: 292, yaw: -.41, pitch: -.17, roll: -.09,
    conditions: [
      'Adhesive capsulitis', 'Full-thickness rotator cuff tear', 'Subacromial impingement',
      'Long head of biceps tendinopathy', 'Glenohumeral osteoarthritis',
    ],
  },
  {
    name: 'Elbow', focus: [733, 517], span: 239, yaw: .32, pitch: .16, roll: -.30,
    conditions: [
      'Tennis elbow', 'Golfer’s elbow', 'Olecranon bursitis',
      'Cubital tunnel syndrome', 'Distal biceps tendinopathy',
    ],
  },
  {
    name: 'Wrist', focus: [775, 706], span: 184, yaw: -.35, pitch: .24, roll: .46,
    conditions: [
      'Carpal tunnel syndrome', 'De Quervain’s tenosynovitis', 'TFCC tear',
      'Wrist osteoarthritis', 'Ganglion cyst',
    ],
  },
  {
    name: 'Neck', focus: [490, 199], span: 286, yaw: .37, pitch: -.10, roll: .06, comingSoon: true,
    conditions: [
      'Cervical radiculopathy', 'Cervical spondylosis', 'Cervicogenic headache',
      'Whiplash-associated disorder', 'Cervical disc herniation',
    ],
  },
  {
    name: 'Upper back', focus: [501, 311], span: 456, yaw: -.08, pitch: -.23, roll: 0, comingSoon: true,
    conditions: [
      'Thoracic myofascial pain', 'Rhomboid muscle strain', 'Thoracic disc herniation',
      'Thoracic outlet syndrome', 'Scapulothoracic dyskinesis',
    ],
  },
]
