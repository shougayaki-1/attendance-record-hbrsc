import {describe,it,expect} from 'vitest';
import {createTeamReturnPath} from './creation-route';
describe('team creation ordinary return',()=>{
  it('preserves the explicitly selected new team and known origin screen',()=>{
    expect(createTeamReturnPath('/attendance-next?teamId=team-b')).toBe('/attendance-next?teamId=team-b');
    expect(createTeamReturnPath('/')).toBe('/');
    expect(createTeamReturnPath('/events')).toBe('/events');
    expect(createTeamReturnPath('/onboarding?mode=create')).toBe('/onboarding?mode=join');
    const id='71000000-0000-4000-8000-000000000031';
    for(const path of ['/help','/privacy','/terms','/teams/'+id,
      ...['dashboard','members','settings','schedule','stats'].map(route=>'/teams/'+id+'/'+route),
      '/events/'+id,'/information/'+id]) {
      expect(createTeamReturnPath(path)).toBe(path);
    }
  });
  it('does not preserve unrecognized destinations',()=>{
    expect(createTeamReturnPath('/teams/create')).toBeNull();
    expect(createTeamReturnPath('/not-offered')).toBeNull();
  });
});
