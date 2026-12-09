-- Fictional listings. Photos: Unsplash (free licence), generic interiors and skyline, no real agency listings.
INSERT INTO listings (id, title, area, beds, baths, sqft, price_aed, highlights, photos, agent_name) VALUES
('marina-2br', '2-bed apartment, Marina Crest Tower', 'Dubai Marina', 2, 2, 1180, 2150000,
 'High floor, full marina view, balcony, 1 parking space, 5 min walk to the metro, vacant on transfer',
 ARRAY['https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1200&q=80',
       'https://images.unsplash.com/photo-1484154218962-a197022b5858?w=1200&q=80',
       'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=1200&q=80'],
 'Layla Haddad'),
('downtown-1br', '1-bed apartment, Boulevard Heights', 'Downtown Dubai', 1, 1, 820, 1650000,
 'Fountain view, fully furnished, gym and pool, walk to Dubai Mall',
 ARRAY['https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1200&q=80',
       'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1200&q=80',
       'https://images.unsplash.com/photo-1505691938895-1758d7feb511?w=1200&q=80'],
 'Omar Siddiqui'),
('palm-4br', '4-bed villa, Frond Residences', 'Palm Jumeirah', 4, 5, 5200, 14500000,
 'Private pool, beach access, maid''s room, upgraded kitchen',
 ARRAY['https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200&q=80',
       'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1200&q=80',
       'https://images.unsplash.com/photo-1560185007-cde436f6a4d0?w=1200&q=80'],
 'Sara Mendes');

-- Two older leads so the board is not empty on camera.
INSERT INTO leads (phone, name, listing_id, stage, status, budget_aed, budget_text, intent, timeline, agent_name, created_at, updated_at) VALUES
('971500000101', 'Daniel K.', 'downtown-1br', 'budget', 'New', NULL, NULL, NULL, NULL, 'Omar Siddiqui', now() - interval '3 hours', now() - interval '3 hours'),
('971500000102', 'Priya S.', 'palm-4br', 'slots', 'Qualified', 14000000, 'around 14M', 'Buying', 'Next 3 months', 'Sara Mendes', now() - interval '1 day', now() - interval '20 hours');
