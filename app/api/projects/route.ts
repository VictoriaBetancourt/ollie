import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('proyectos_mock')
      .select('*')
      .order('nombre_proyecto', { ascending: true });

    if (error) throw error;

    return NextResponse.json({ proyectos: data || [] });
  } catch (error) {
    console.error('Error al obtener proyectos de Supabase:', error);
    return NextResponse.json(
      {
        error: 'No se pudieron obtener los proyectos.',
        detalles: error instanceof Error ? error.message : 'Error desconocido',
      },
      { status: 500 }
    );
  }
}

