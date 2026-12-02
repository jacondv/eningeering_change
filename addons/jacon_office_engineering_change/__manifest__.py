{
    'name': 'Office Documents - Engineering Change',
    'version': '19.0.1.0.0',
    'category': 'Productivity',
    'summary': 'A Documents tab on the Engineering Change form',
    'description': """
Office Documents - Engineering Change
=====================================
Glue between `jacon_office` and Engineering Changes: makes a request own Office
Documents and shows them in a Documents tab on its form (once the request has
its Request No). Installed automatically when both are present; removing it only
removes the tab.
""",
    'author': 'Jacon',
    'license': 'LGPL-3',
    'depends': ['jacon_office', 'engineering_change'],
    'data': [
        'views/engineering_change_views.xml',
    ],
    'auto_install': True,
    'installable': True,
    'application': False,
}
