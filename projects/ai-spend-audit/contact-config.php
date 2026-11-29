<?php
// Contact form settings. Edit these two addresses before uploading.
return [
    // Where enquiries are delivered.
    'to' => 'YOUR_INBOX@example.com',
    // Must be a mailbox on your own domain (create it in Hostinger > Emails),
    // otherwise many providers mark the message as spam.
    'from' => 'website@YOUR_DOMAIN.com',
    'subject_prefix' => '[Website] Call request',
    // Max submissions per visitor per hour.
    'rate_limit_per_hour' => 5,
];
