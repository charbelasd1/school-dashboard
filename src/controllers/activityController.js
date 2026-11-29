// Audit trail: every create / update / delete / enrollment / role change.
const Activity = require('../models/Activity');
const { paginate } = require('../utils/list');

const ENTITIES = ['teacher', 'course', 'student', 'user'];
const ACTIONS = ['create', 'update', 'delete', 'enroll', 'unenroll', 'role', 'register'];

exports.index = async (req, res) => {
  const filter = {};
  if (ENTITIES.includes(req.query.entity)) filter.entity = req.query.entity;
  if (ACTIONS.includes(req.query.action)) filter.action = req.query.action;
  const pager = await paginate(Activity, filter, req.query, 25);
  const items = await Activity.find(filter).sort({ createdAt: -1 }).skip(pager.skip).limit(pager.pageSize).lean();

  // Group by calendar day for the timeline
  const groups = [];
  for (const a of items) {
    const key = new Date(a.createdAt).toDateString();
    let g = groups[groups.length - 1];
    if (!g || g.key !== key) groups.push((g = { key, date: a.createdAt, items: [] }));
    g.items.push(a);
  }

  res.render('activity/index', {
    title: 'Activity',
    groups,
    pager,
    entity: filter.entity || '',
    action: filter.action || '',
    entities: ENTITIES,
    actions: ACTIONS,
  });
};
