"""Backfill per-change action numbers for existing tasks."""


def migrate(cr, version):
    cr.execute("""
        WITH numbered_tasks AS (
            SELECT id,
                   ROW_NUMBER() OVER (
                       PARTITION BY change_id
                       ORDER BY create_date, id
                   ) AS number
              FROM project_task
             WHERE change_id IS NOT NULL
        )
        UPDATE project_task task
           SET action_number = LPAD(
               numbered_tasks.number::text,
               GREATEST(3, LENGTH(numbered_tasks.number::text)),
               '0')
          FROM numbered_tasks
         WHERE task.id = numbered_tasks.id
    """)
    cr.execute("""
        UPDATE engineering_change change
           SET action_number_next = (
               SELECT COUNT(*)
                 FROM project_task task
                WHERE task.change_id = change.id
           )
    """)
