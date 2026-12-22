'use client';

import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import ErrorMessage from './ErrorMessage';

// Web3Forms delivers submissions by email to the address the key was created for,
// so that address never appears in the page. The key is safe to expose publicly.
// NEXT_PUBLIC_WEB3FORMS_KEY can override it, e.g. for a test form.
const WEB3FORMS_KEY = process.env.NEXT_PUBLIC_WEB3FORMS_KEY || '18a405d0-5d0a-476f-a0b2-f90d53a3cdcc';

type Status = 'idle' | 'sending' | 'sent' | 'error';

export default function ContactForm() {
  const [status, setStatus] = useState<Status>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!WEB3FORMS_KEY) return;
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));

    setStatus('sending');
    setErrorMessage('');
    try {
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          ...data,
          access_key: WEB3FORMS_KEY,
          subject: `Chemical Funding Atlas message from ${data.name || 'a visitor'}`,
          from_name: 'Chemical Funding Atlas contact form',
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'The message could not be sent.');
      }
      form.reset();
      setStatus('sent');
    } catch (err) {
      setStatus('error');
      setErrorMessage(
        `${err instanceof Error ? err.message : 'The message could not be sent.'} Please try again in a moment.`
      );
    }
  };

  if (!WEB3FORMS_KEY) {
    return (
      <p className="text-gray-700">
        The contact form is not set up yet. Please check back soon.
      </p>
    );
  }

  if (status === 'sent') {
    return (
      <div role="status" className="flex items-start gap-3 text-green-800">
        <CheckCircle2 className="shrink-0 mt-0.5" size={22} />
        <div>
          <p className="font-semibold">Thanks, your message was sent.</p>
          <p className="text-sm text-green-700">We&apos;ll get back to you at the email address you gave.</p>
          <button
            type="button"
            onClick={() => setStatus('idle')}
            className="mt-3 text-sm font-medium text-blue-600 hover:text-blue-800"
          >
            Send another message
          </button>
        </div>
      </div>
    );
  }

  const inputClass =
    'w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder-gray-400 text-gray-900';

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Honeypot: hidden from people, filled in by bots. */}
      <input type="checkbox" name="botcheck" className="hidden" tabIndex={-1} autoComplete="off" />
      <div>
        <label htmlFor="name" className="block text-sm font-semibold text-gray-900 mb-2">Name</label>
        <input type="text" id="name" name="name" required placeholder="Your name" className={inputClass} />
      </div>
      <div>
        <label htmlFor="email" className="block text-sm font-semibold text-gray-900 mb-2">Email</label>
        <input type="email" id="email" name="email" required placeholder="your.email@example.com" className={inputClass} />
      </div>
      <div>
        <label htmlFor="message" className="block text-sm font-semibold text-gray-900 mb-2">Message</label>
        <textarea id="message" name="message" rows={5} required placeholder="Your message here..." className={inputClass} />
      </div>
      {status === 'error' && <ErrorMessage message={errorMessage} />}
      <button
        type="submit"
        disabled={status === 'sending'}
        className="w-full bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 text-white font-semibold py-3 rounded-lg transition-colors"
      >
        {status === 'sending' ? 'Sending...' : 'Send Message'}
      </button>
    </form>
  );
}
